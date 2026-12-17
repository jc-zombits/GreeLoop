from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update
from sqlalchemy.orm import selectinload
from typing import Optional, List
from uuid import UUID, uuid5
from datetime import datetime, timedelta, timezone
from decimal import Decimal
import json

from app.core.database import get_db
from app.core.dependencies import (
    get_current_user, 
    get_current_active_user,
    validate_uuid
)
from app.models.user import User
from app.models.item import Item, ItemStatus
from app.models.exchange import Exchange, ExchangeStatus
from app.models.message import Message, MessageType
from app.schemas.exchange import (
    ExchangeCreate,
    ExchangeResponse,
    ExchangeDetailResponse,
    ExchangeListItem,
    ExchangeSearchParams,
    ExchangeSearchResponse,
    ExchangeUpdate,
    MeetingInfoUpdate,
    MeetingConfirmation,
    ExchangeCompletion,
    ExchangeCancellation,
    ExchangeRejection,
    ExchangeTimelineEvent,
    ExchangeTimelineResponse,
    ExchangeNotificationSettings,
    ExchangeReminderSettings,
    ExchangeReportRequest,
    ExchangeMetrics,
    ExchangeSuggestion,
    UserExchangeStats
)
from app.schemas.exchange_simple import ExchangeCreateResponse

router = APIRouter()


@router.post("/", response_model=ExchangeCreateResponse)
async def create_exchange(
    exchange_data: ExchangeCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Crear una nueva solicitud de intercambio"""
    
    # Verificar que el ítem solicitado existe y está disponible
    requested_item_query = select(Item).filter(
        Item.id == exchange_data.owner_item_id,
        Item.status == ItemStatus.AVAILABLE,
        Item.is_active == True
    )
    result = await db.execute(requested_item_query)
    requested_item = result.scalar_one_or_none()
    
    if not requested_item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ítem solicitado no encontrado o no disponible"
        )
    
    # Verificar que no es el propietario del ítem
    if requested_item.owner_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No puedes crear un intercambio con tu propio ítem"
        )
    
    # Verificar que el ítem ofrecido existe y le pertenece
    offered_item_query = select(Item).filter(
        Item.id == exchange_data.requester_item_id,
        Item.owner_id == current_user.id,
        Item.status == ItemStatus.AVAILABLE,
        Item.is_active == True
    )
    result = await db.execute(offered_item_query)
    offered_item = result.scalar_one_or_none()
    
    if not offered_item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tu ítem no fue encontrado o no está disponible"
        )
    
    # Verificar que no hay un intercambio pendiente entre los mismos ítems
    existing_exchange_query = select(Exchange).filter(
        Exchange.requested_item_id == exchange_data.owner_item_id,
        Exchange.offered_item_id == exchange_data.requester_item_id,
        Exchange.status.in_([ExchangeStatus.PENDING, ExchangeStatus.ACCEPTED, ExchangeStatus.CONFIRMED])
    )
    result = await db.execute(existing_exchange_query)
    existing_exchange = result.scalar_one_or_none()
    
    if existing_exchange:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ya existe un intercambio activo entre estos ítems"
        )
    
    # Validar diferencia en efectivo si se especifica
    # TODO: Implementar campos accepts_cash_difference y max_cash_difference en el modelo Item
    # if exchange_data.cash_difference:
    #     if not owner_item.accepts_cash_difference:
    #         raise HTTPException(
    #             status_code=status.HTTP_400_BAD_REQUEST,
    #             detail="El propietario del ítem no acepta diferencias en efectivo"
    #         )
    #     
    #     if owner_item.max_cash_difference and abs(exchange_data.cash_difference) > owner_item.max_cash_difference:
    #         raise HTTPException(
    #             status_code=status.HTTP_400_BAD_REQUEST,
    #             detail=f"La diferencia en efectivo excede el máximo permitido ({owner_item.max_cash_difference})"
    #         )
    
    # Crear el intercambio
    new_exchange = Exchange(
        requested_item_id=exchange_data.owner_item_id,
        offered_item_id=exchange_data.requester_item_id,
        requester_id=current_user.id,
        owner_id=requested_item.owner_id,
        initial_message=exchange_data.message,
        status=ExchangeStatus.PENDING,
        requires_additional_payment=bool(exchange_data.proposed_cash_difference),
        additional_payment_amount=(
            str(exchange_data.proposed_cash_difference) if exchange_data.proposed_cash_difference else None
        ),
    )
    
    db.add(new_exchange)
    await db.commit()
    await db.refresh(new_exchange)
    
    # Crear mensaje inicial si se proporcionó
    if exchange_data.message:
        initial_message = Message(
            exchange_id=new_exchange.id,
            sender_id=current_user.id,
            receiver_id=requested_item.owner_id,
            content=exchange_data.message,
            message_type=MessageType.TEXT
        )
        db.add(initial_message)
        await db.commit()
    
    # TODO: Enviar notificación al propietario del ítem
    
    return new_exchange


ACTIVE_STATUSES = [
    ExchangeStatus.PENDING,
    ExchangeStatus.ACCEPTED,
    ExchangeStatus.COUNTER_OFFERED,
    ExchangeStatus.CONFIRMED,
    ExchangeStatus.IN_PROGRESS,
]


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _aware(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is not None and dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def _exchange_options():
    return (
        selectinload(Exchange.requester),
        selectinload(Exchange.owner),
        selectinload(Exchange.requested_item).selectinload(Item.images),
        selectinload(Exchange.requested_item).selectinload(Item.owner),
        selectinload(Exchange.offered_item).selectinload(Item.images),
        selectinload(Exchange.offered_item).selectinload(Item.owner),
    )


async def _get_exchange(db: AsyncSession, exchange_id: UUID, user: User, refresh: bool = False) -> Exchange:
    """Cargar un intercambio en el que participa el usuario (404 si no).
    Con refresh=True recarga desde la base los objetos ya presentes en la sesión."""
    stmt = (
        select(Exchange)
        .where(
            Exchange.id == exchange_id,
            (Exchange.requester_id == user.id) | (Exchange.owner_id == user.id),
        )
        .options(*_exchange_options())
    )
    if refresh:
        stmt = stmt.execution_options(populate_existing=True)
    exchange = (await db.execute(stmt)).scalar_one_or_none()
    if not exchange:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Intercambio no encontrado")
    return exchange


def _item_info(item: Item) -> dict:
    return {
        "id": item.id,
        "title": item.title,
        "condition": item.condition.value if item.condition else "",
        "estimated_value": item.estimated_value,
        "primary_image_url": item.main_image_url,
        "owner_id": item.owner_id,
        "owner_username": item.owner.username if item.owner else "Usuario",
        "owner_rating": item.owner.reputation_score if item.owner else None,
    }


def _requires_action(exchange: Exchange, user_id: UUID) -> bool:
    is_requester = user_id == exchange.requester_id
    if exchange.status == ExchangeStatus.PENDING:
        return not is_requester
    if exchange.status == ExchangeStatus.ACCEPTED:
        return True  # falta acordar el encuentro
    if exchange.status == ExchangeStatus.CONFIRMED:
        return not (exchange.meeting_confirmed_by_requester if is_requester else exchange.meeting_confirmed_by_owner)
    if exchange.status == ExchangeStatus.IN_PROGRESS:
        return not (exchange.completed_by_requester if is_requester else exchange.completed_by_owner)
    return False


def _days_since(dt: Optional[datetime]) -> int:
    return (_now() - _aware(dt)).days if dt else 0


def exchange_detail(exchange: Exchange) -> ExchangeDetailResponse:
    """Detalle del intercambio. requester_item es lo que ofrece quien propone;
    owner_item es lo que pide (el ítem del propietario)."""
    cash = exchange.additional_payment_amount if exchange.requires_additional_payment else None
    return ExchangeDetailResponse(
        id=exchange.id,
        status=exchange.status,
        requester_id=exchange.requester_id,
        owner_id=exchange.owner_id,
        requester_item=_item_info(exchange.offered_item),
        owner_item=_item_info(exchange.requested_item),
        initial_message=exchange.initial_message,
        proposed_cash_difference=cash,
        final_cash_difference=cash if exchange.status == ExchangeStatus.COMPLETED else None,
        meeting_date=exchange.meeting_datetime,
        meeting_location=exchange.meeting_location,
        meeting_notes=None,
        requester_meeting_confirmed=bool(exchange.meeting_confirmed_by_requester),
        owner_meeting_confirmed=bool(exchange.meeting_confirmed_by_owner),
        requester_completed=bool(exchange.completed_by_requester),
        owner_completed=bool(exchange.completed_by_owner),
        completion_notes=exchange.completion_notes,
        created_at=exchange.created_at,
        updated_at=exchange.updated_at,
        accepted_at=exchange.accepted_at,
        meeting_confirmed_at=exchange.confirmed_at,
        completed_at=exchange.completed_at,
        cancelled_at=exchange.cancelled_at,
        status_display=exchange.status_display,
        can_cancel=exchange.status in ACTIVE_STATUSES,
        can_confirm_meeting=exchange.status == ExchangeStatus.CONFIRMED,
        can_complete=exchange.status == ExchangeStatus.IN_PROGRESS,
        days_since_created=_days_since(exchange.created_at),
    )


async def _reload(db: AsyncSession, exchange: Exchange, user: User) -> ExchangeDetailResponse:
    exchange_id = exchange.id
    await db.commit()
    return exchange_detail(await _get_exchange(db, exchange_id, user, refresh=True))


def _set_items_status(exchange: Exchange, new_status: ItemStatus):
    for item in (exchange.requested_item, exchange.offered_item):
        if item is not None:
            item.status = new_status


@router.get("/", response_model=ExchangeSearchResponse)
async def get_exchanges(
    search_params: ExchangeSearchParams = Depends(),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Obtener intercambios del usuario"""

    filters = []
    if search_params.user_role == "requester":
        filters.append(Exchange.requester_id == current_user.id)
    elif search_params.user_role == "owner":
        filters.append(Exchange.owner_id == current_user.id)
    else:
        filters.append((Exchange.requester_id == current_user.id) | (Exchange.owner_id == current_user.id))
    if search_params.status:
        filters.append(Exchange.status == search_params.status)
    if search_params.item_id:
        filters.append((Exchange.requested_item_id == search_params.item_id) |
                       (Exchange.offered_item_id == search_params.item_id))
    if search_params.other_user_id:
        filters.append((Exchange.requester_id == search_params.other_user_id) |
                       (Exchange.owner_id == search_params.other_user_id))
    if search_params.created_after:
        filters.append(Exchange.created_at >= search_params.created_after)
    if search_params.created_before:
        filters.append(Exchange.created_at <= search_params.created_before)
    if search_params.meeting_date_after:
        filters.append(Exchange.meeting_datetime >= search_params.meeting_date_after)
    if search_params.meeting_date_before:
        filters.append(Exchange.meeting_datetime <= search_params.meeting_date_before)
    if search_params.has_meeting_scheduled is not None:
        filters.append(Exchange.meeting_datetime.isnot(None) if search_params.has_meeting_scheduled
                       else Exchange.meeting_datetime.is_(None))

    sort_columns = {
        "created_at": Exchange.created_at,
        "updated_at": Exchange.updated_at,
        "meeting_date": Exchange.meeting_datetime,
        "status": Exchange.status,
    }
    column = sort_columns.get(search_params.sort_by or "created_at", Exchange.created_at)
    order = column.asc() if search_params.sort_order == "asc" else column.desc()

    exchanges = (await db.execute(
        select(Exchange).where(*filters).options(*_exchange_options()).order_by(order)
    )).scalars().all()

    if search_params.requires_action is not None:
        exchanges = [e for e in exchanges if _requires_action(e, current_user.id) == search_params.requires_action]

    total = len(exchanges)
    total_pages = max(1, (total + search_params.page_size - 1) // search_params.page_size)
    start = (search_params.page - 1) * search_params.page_size
    page_items = exchanges[start:start + search_params.page_size]

    exchange_list = []
    for exchange in page_items:
        is_requester = exchange.requester_id == current_user.id
        other = exchange.owner if is_requester else exchange.requester
        exchange_list.append(ExchangeListItem(
            id=exchange.id,
            status=exchange.status,
            requester_item_title=exchange.offered_item.title if exchange.offered_item else "Ítem ofrecido",
            requester_item_image=exchange.offered_item.main_image_url if exchange.offered_item else None,
            owner_item_title=exchange.requested_item.title if exchange.requested_item else "Ítem solicitado",
            owner_item_image=exchange.requested_item.main_image_url if exchange.requested_item else None,
            other_user_id=other.id if other else (exchange.owner_id if is_requester else exchange.requester_id),
            other_user_username=other.username if other else "Usuario",
            other_user_rating=other.reputation_score if other else None,
            proposed_cash_difference=exchange.additional_payment_amount if exchange.requires_additional_payment else None,
            meeting_date=exchange.meeting_datetime,
            created_at=exchange.created_at,
            updated_at=exchange.updated_at,
            status_display=exchange.status_display,
            requires_action=_requires_action(exchange, current_user.id),
            days_since_created=_days_since(exchange.created_at),
        ))

    status_counts: dict = {}
    for exchange in exchanges:
        status_counts[exchange.status.value] = status_counts.get(exchange.status.value, 0) + 1

    return ExchangeSearchResponse(
        exchanges=exchange_list,
        total=total,
        page=search_params.page,
        page_size=search_params.page_size,
        total_pages=total_pages,
        has_next=search_params.page < total_pages,
        has_prev=search_params.page > 1,
        status_counts=status_counts,
        pending_actions=sum(1 for e in exchanges if _requires_action(e, current_user.id)),
    )


@router.get("/stats/user", response_model=UserExchangeStats)
async def get_user_exchange_stats(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Obtener estadísticas de intercambios del usuario"""

    exchanges = (await db.execute(
        select(Exchange)
        .where((Exchange.requester_id == current_user.id) | (Exchange.owner_id == current_user.id))
        .options(selectinload(Exchange.requested_item), selectinload(Exchange.offered_item))
    )).scalars().all()

    def count(rows, *statuses):
        return sum(1 for e in rows if not statuses or e.status in statuses)

    as_requester = [e for e in exchanges if e.requester_id == current_user.id]
    as_owner = [e for e in exchanges if e.owner_id == current_user.id]
    completed = [e for e in exchanges if e.status == ExchangeStatus.COMPLETED]

    def rate(rows):
        return round(count(rows, ExchangeStatus.COMPLETED) / len(rows) * 100, 2) if rows else 0.0

    durations = [
        (_aware(e.completed_at) - _aware(e.created_at)).days
        for e in completed if e.completed_at and e.created_at
    ]
    values = [
        Decimal(str(e.requested_item.estimated_value))
        for e in completed if e.requested_item and e.requested_item.estimated_value
    ]

    return UserExchangeStats(
        total_exchanges=len(exchanges),
        completed_exchanges=len(completed),
        pending_exchanges=count(exchanges, ExchangeStatus.PENDING),
        cancelled_exchanges=count(exchanges, ExchangeStatus.CANCELLED),
        as_requester_total=len(as_requester),
        as_requester_completed=count(as_requester, ExchangeStatus.COMPLETED),
        as_requester_success_rate=rate(as_requester),
        as_owner_total=len(as_owner),
        as_owner_completed=count(as_owner, ExchangeStatus.COMPLETED),
        as_owner_success_rate=rate(as_owner),
        average_completion_days=round(sum(durations) / len(durations), 1) if durations else None,
        fastest_completion_days=min(durations) if durations else None,
        total_value_exchanged=sum(values) if values else None,
        average_exchange_value=(sum(values) / len(values)) if values else None,
    )


@router.get("/suggestions/{item_id}", response_model=List[ExchangeSuggestion])
async def get_exchange_suggestions(
    item_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Obtener sugerencias de intercambio para un ítem propio"""

    user_item = (await db.execute(
        select(Item).where(Item.id == item_id, Item.owner_id == current_user.id)
    )).scalar_one_or_none()
    if not user_item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ítem no encontrado")

    base = [
        Item.owner_id != current_user.id,
        Item.status == ItemStatus.AVAILABLE,
        Item.is_active == True,
    ]
    options = (selectinload(Item.owner), selectinload(Item.images))
    candidates: dict = {}

    def add(items, score: float, reason: str):
        for item in items:
            entry = candidates.setdefault(item.id, {"item": item, "score": 0.0, "reasons": []})
            entry["score"] = max(entry["score"], score)
            entry["reasons"].append(reason)

    if user_item.estimated_value:
        margin = user_item.estimated_value * 0.3  # ±30%
        add((await db.execute(select(Item).where(
            *base,
            Item.estimated_value.between(user_item.estimated_value - margin, user_item.estimated_value + margin),
        ).options(*options).limit(5))).scalars().all(), 0.85, "Valor similar")

    preferred: list = []
    if user_item.preferred_categories:
        try:
            preferred = [UUID(c) for c in json.loads(user_item.preferred_categories)]
        except (ValueError, TypeError):
            preferred = []
    if preferred:
        add((await db.execute(select(Item).where(
            *base, Item.category_id.in_(preferred)
        ).options(*options).limit(5))).scalars().all(), 0.75, "Categoría preferida")

    if user_item.location_description:
        add((await db.execute(select(Item).where(
            *base, Item.location_description == user_item.location_description
        ).options(*options).limit(5))).scalars().all(), 0.7, "Ubicación cercana")

    ranked = sorted(candidates.values(), key=lambda c: c["score"], reverse=True)[:10]
    return [
        ExchangeSuggestion(
            suggested_item_id=c["item"].id,
            suggested_item_title=c["item"].title,
            suggested_item_image=c["item"].main_image_url,
            owner_id=c["item"].owner_id,
            owner_username=c["item"].owner.username if c["item"].owner else "Usuario",
            owner_rating=c["item"].owner.reputation_score if c["item"].owner else None,
            match_score=c["score"],
            match_reasons=c["reasons"],
            distance_km=None,
        )
        for c in ranked
    ]


@router.get("/{exchange_id}", response_model=ExchangeDetailResponse)
async def get_exchange(
    exchange_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Obtener detalles de un intercambio (marca sus mensajes como leídos)"""

    exchange = await _get_exchange(db, exchange_id, current_user)

    await db.execute(
        update(Message)
        .where(
            Message.exchange_id == exchange_id,
            Message.receiver_id == current_user.id,
            Message.is_read == False,
        )
        .values(is_read=True, read_at=_now())
        .execution_options(synchronize_session=False)
    )
    await db.commit()

    return exchange_detail(exchange)


@router.put("/{exchange_id}", response_model=ExchangeDetailResponse)
async def update_exchange(
    exchange_update: ExchangeUpdate,
    exchange_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Modificar la propuesta (solo quien la hizo y mientras esté pendiente)"""

    exchange = await _get_exchange(db, exchange_id, current_user)
    if current_user.id != exchange.requester_id or exchange.status != ExchangeStatus.PENDING:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Solo quien propuso el intercambio puede modificarlo mientras está pendiente"
        )

    if exchange_update.message is not None:
        exchange.initial_message = exchange_update.message
    if exchange_update.proposed_cash_difference is not None:
        amount = float(exchange_update.proposed_cash_difference)
        exchange.requires_additional_payment = amount > 0
        exchange.additional_payment_amount = str(exchange_update.proposed_cash_difference) if amount > 0 else None

    return await _reload(db, exchange, current_user)


@router.post("/{exchange_id}/accept", response_model=ExchangeDetailResponse)
async def accept_exchange(
    exchange_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Aceptar un intercambio (solo el propietario del ítem pedido)"""

    exchange = await _get_exchange(db, exchange_id, current_user)
    if current_user.id != exchange.owner_id or exchange.status != ExchangeStatus.PENDING:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Solo el propietario puede aceptar un intercambio pendiente"
        )

    # Ambos ítems deben seguir disponibles
    for item in (exchange.requested_item, exchange.offered_item):
        if item is None or item.status != ItemStatus.AVAILABLE or not item.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Alguno de los ítems ya no está disponible"
            )

    exchange.status = ExchangeStatus.ACCEPTED
    exchange.accepted_at = _now()
    _set_items_status(exchange, ItemStatus.RESERVED)

    return await _reload(db, exchange, current_user)


@router.post("/{exchange_id}/reject", response_model=ExchangeDetailResponse)
async def reject_exchange(
    exchange_id: UUID,
    rejection: Optional[ExchangeRejection] = None,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Rechazar un intercambio (solo el propietario, mientras esté pendiente)"""

    exchange = await _get_exchange(db, exchange_id, current_user)
    if current_user.id != exchange.owner_id or exchange.status != ExchangeStatus.PENDING:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Solo el propietario puede rechazar un intercambio pendiente"
        )

    exchange.status = ExchangeStatus.REJECTED
    exchange.rejected_at = _now()
    exchange.rejection_reason = rejection.text if rejection else None

    return await _reload(db, exchange, current_user)


@router.post("/{exchange_id}/meeting", response_model=ExchangeDetailResponse)
async def arrange_meeting(
    meeting_info: MeetingInfoUpdate,
    exchange_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Proponer (o cambiar) fecha y lugar del encuentro.
    Quien propone queda confirmado; la otra parte debe confirmar."""

    exchange = await _get_exchange(db, exchange_id, current_user)
    if exchange.status not in (ExchangeStatus.ACCEPTED, ExchangeStatus.CONFIRMED):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El intercambio debe estar aceptado para acordar el encuentro"
        )

    is_requester = current_user.id == exchange.requester_id
    when = meeting_info.meeting_date
    exchange.meeting_datetime = when.astimezone(timezone.utc) if when.tzinfo else when
    exchange.meeting_location = meeting_info.meeting_location
    exchange.meeting_confirmed_by_requester = is_requester
    exchange.meeting_confirmed_by_owner = not is_requester
    exchange.status = ExchangeStatus.CONFIRMED
    exchange.confirmed_at = None

    summary = f"Encuentro propuesto para el {when:%Y-%m-%d %H:%M} en {meeting_info.meeting_location}."
    if meeting_info.meeting_notes:
        summary += f" Notas: {meeting_info.meeting_notes}"
    db.add(Message(
        exchange_id=exchange.id,
        sender_id=current_user.id,
        receiver_id=exchange.owner_id if is_requester else exchange.requester_id,
        content=summary,
        message_type=MessageType.EXCHANGE_UPDATE,
    ))

    return await _reload(db, exchange, current_user)


@router.post("/{exchange_id}/confirm", response_model=ExchangeDetailResponse)
async def confirm_meeting(
    confirmation: MeetingConfirmation,
    exchange_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Confirmar el encuentro propuesto. Con ambas confirmaciones pasa a 'en progreso'."""

    exchange = await _get_exchange(db, exchange_id, current_user)
    if exchange.status != ExchangeStatus.CONFIRMED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No hay un encuentro pendiente de confirmar"
        )

    if current_user.id == exchange.requester_id:
        exchange.meeting_confirmed_by_requester = True
    else:
        exchange.meeting_confirmed_by_owner = True

    if exchange.meeting_confirmed_by_requester and exchange.meeting_confirmed_by_owner:
        exchange.status = ExchangeStatus.IN_PROGRESS
        exchange.confirmed_at = _now()

    return await _reload(db, exchange, current_user)


@router.post("/{exchange_id}/complete", response_model=ExchangeDetailResponse)
async def complete_exchange(
    completion: ExchangeCompletion,
    exchange_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Marcar el intercambio como realizado. Se completa cuando ambas partes lo marcan."""

    exchange = await _get_exchange(db, exchange_id, current_user)
    if exchange.status != ExchangeStatus.IN_PROGRESS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ambas partes deben confirmar el encuentro antes de completar el intercambio"
        )
    if not completion.completed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Si el intercambio no se realizó, cancélalo o repórtalo"
        )

    if current_user.id == exchange.requester_id:
        exchange.completed_by_requester = True
    else:
        exchange.completed_by_owner = True
    if completion.completion_notes:
        exchange.completion_notes = completion.completion_notes

    if exchange.completed_by_requester and exchange.completed_by_owner:
        exchange.status = ExchangeStatus.COMPLETED
        exchange.completed_at = _now()
        _set_items_status(exchange, ItemStatus.EXCHANGED)
        for user in (exchange.requester, exchange.owner):
            if user is not None:
                user.total_exchanges = (user.total_exchanges or 0) + 1
                user.successful_exchanges = (user.successful_exchanges or 0) + 1

        # Las demás propuestas activas sobre estos ítems ya no son posibles
        item_ids = [exchange.requested_item_id, exchange.offered_item_id]
        await db.execute(
            update(Exchange)
            .where(
                Exchange.id != exchange.id,
                Exchange.status.in_(ACTIVE_STATUSES),
                Exchange.requested_item_id.in_(item_ids) | Exchange.offered_item_id.in_(item_ids),
            )
            .values(status=ExchangeStatus.CANCELLED, cancelled_at=_now())
            .execution_options(synchronize_session=False)
        )

    return await _reload(db, exchange, current_user)


@router.post("/{exchange_id}/cancel", response_model=ExchangeDetailResponse)
async def cancel_exchange(
    exchange_id: UUID,
    cancellation: Optional[ExchangeCancellation] = None,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Cancelar un intercambio activo (cualquiera de las partes)"""

    exchange = await _get_exchange(db, exchange_id, current_user)
    if exchange.status not in ACTIVE_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Solo se pueden cancelar intercambios activos"
        )

    # Si los ítems estaban reservados para este intercambio, liberarlos
    if exchange.status != ExchangeStatus.PENDING:
        _set_items_status(exchange, ItemStatus.AVAILABLE)

    exchange.status = ExchangeStatus.CANCELLED
    exchange.cancelled_at = _now()
    exchange.rejection_reason = cancellation.text if cancellation else None

    return await _reload(db, exchange, current_user)


@router.get("/{exchange_id}/timeline", response_model=List[ExchangeTimelineEvent])
async def get_exchange_timeline(
    exchange_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Obtener línea de tiempo del intercambio"""

    exchange = await _get_exchange(db, exchange_id, current_user)
    requester = exchange.requester
    owner = exchange.owner
    events = [
        ("created", "Propuesta enviada", "Se propuso el intercambio", exchange.created_at, requester),
        ("accepted", "Propuesta aceptada", "El propietario aceptó el intercambio", exchange.accepted_at, owner),
        ("rejected", "Propuesta rechazada", "El propietario rechazó el intercambio", exchange.rejected_at, owner),
        ("meeting_confirmed", "Encuentro confirmado", "Ambas partes confirmaron el encuentro", exchange.confirmed_at, None),
        ("completed", "Intercambio completado", "Ambas partes confirmaron el intercambio", exchange.completed_at, None),
        ("cancelled", "Intercambio cancelado", "El intercambio fue cancelado", exchange.cancelled_at, None),
    ]
    timeline = [
        ExchangeTimelineEvent(
            id=uuid5(exchange.id, event_type),
            event_type=event_type,
            title=title,
            description=description,
            user_id=user.id if user else None,
            user_username=user.username if user else None,
            created_at=when,
        )
        for event_type, title, description, when, user in events
        if when is not None
    ]
    timeline.sort(key=lambda e: _aware(e.created_at))
    return timeline


@router.post("/{exchange_id}/report")
async def report_exchange_problem(
    problem_report: ExchangeReportRequest,
    exchange_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Reportar un problema con el intercambio"""

    await _get_exchange(db, exchange_id, current_user)

    # TODO: Implementar sistema de reportes
    return {
        "message": "Reporte enviado exitosamente",
        "reference_number": f"EXC-RPT-{datetime.now(timezone.utc).timestamp()}",
        "support_contact": "support@greenloop.com"
    }
