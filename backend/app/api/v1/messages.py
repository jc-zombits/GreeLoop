from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, and_, or_, func
from sqlalchemy.orm import selectinload
from typing import Optional, List
from uuid import UUID
from datetime import datetime, timedelta, timezone
import json

from app.core.database import get_db
from app.core.dependencies import get_current_active_user
from app.models.user import User
from app.models.message import Message, MessageType
from app.models.exchange import Exchange
from app.schemas.message import (
    MessageCreate,
    MessageResponse,
    MessageListItem,
    ConversationResponse,
    ConversationListResponse,
    MessageSearchParams,
    MessageSearchResponse,
    MarkMessagesReadRequest,
    UserMessageStats
)

router = APIRouter()


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _user_info(user: Optional[User]) -> dict:
    if user is None:
        return {}
    return {
        "id": user.id,
        "name": f"{user.first_name} {user.last_name}",
        "username": user.username,
        "avatar": user.avatar_url,
    }


def _metadata(message: Message) -> dict:
    if not message.message_metadata:
        return {}
    try:
        return json.loads(message.message_metadata)
    except (ValueError, TypeError):
        return {}


def _message_response(message: Message) -> MessageResponse:
    return MessageResponse(
        id=message.id,
        content=message.content,
        message_type=message.message_type,
        sender_id=message.sender_id,
        receiver_id=message.receiver_id,
        exchange_id=message.exchange_id,
        reply_to_id=None,
        is_read=message.is_read,
        is_deleted_by_sender=message.is_deleted_by_sender,
        is_deleted_by_receiver=message.is_deleted_by_receiver,
        metadata=_metadata(message),
        created_at=message.created_at,
        updated_at=message.updated_at,
        read_at=message.read_at,
        sender=_user_info(message.sender),
        receiver=_user_info(message.receiver),
    )


def _list_item(message: Message) -> MessageListItem:
    return MessageListItem(
        id=message.id,
        content=message.content,
        message_type=message.message_type,
        sender_id=message.sender_id,
        sender_username=message.sender.username if message.sender else "Usuario",
        sender_avatar=message.sender.avatar_url if message.sender else None,
        is_read=message.is_read,
        created_at=message.created_at,
    )


def _between(a: UUID, b: UUID):
    return or_(
        and_(Message.sender_id == a, Message.receiver_id == b),
        and_(Message.sender_id == b, Message.receiver_id == a),
    )


def _visible_to(user_id: UUID):
    """Mensajes del usuario que no ha borrado de su lado"""
    return or_(
        and_(Message.sender_id == user_id, Message.is_deleted_by_sender == False),
        and_(Message.receiver_id == user_id, Message.is_deleted_by_receiver == False),
    )


def _with_users():
    return (selectinload(Message.sender), selectinload(Message.receiver))


@router.get("/conversations", response_model=ConversationListResponse)
async def get_conversations(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Obtener lista de conversaciones del usuario"""

    messages = (await db.execute(
        select(Message)
        .where(_visible_to(current_user.id))
        .options(*_with_users(), selectinload(Message.exchange))
        .order_by(Message.created_at.desc())
    )).scalars().all()

    # Agrupar por el otro usuario (los mensajes vienen del más reciente al más antiguo)
    grouped: dict = {}
    for message in messages:
        is_mine = message.sender_id == current_user.id
        other_id = message.receiver_id if is_mine else message.sender_id
        conv = grouped.setdefault(other_id, {
            "other": message.receiver if is_mine else message.sender,
            "last": message,
            "first": message,
            "total": 0,
            "unread": 0,
        })
        conv["first"] = message
        conv["total"] += 1
        if not is_mine and not message.is_read:
            conv["unread"] += 1

    conversations = []
    for other_id, conv in grouped.items():
        last = conv["last"]
        exchange = last.exchange
        ids = sorted([str(current_user.id), str(other_id)])
        conversations.append(ConversationResponse(
            conversation_id=f"{ids[0]}_{ids[1]}",
            other_user={**_user_info(conv["other"]), "is_online": False},
            exchange={"id": exchange.id, "status": exchange.status.value} if exchange else None,
            last_message=_list_item(last),
            total_messages=conv["total"],
            unread_count=conv["unread"],
            created_at=conv["first"].created_at,
            updated_at=last.created_at,
        ))

    start = (page - 1) * limit
    return ConversationListResponse(
        conversations=conversations[start:start + limit],
        total=len(conversations),
        unread_conversations=sum(1 for c in conversations if c.unread_count > 0),
        total_unread_messages=sum(c.unread_count for c in conversations),
    )


@router.get("/conversation/{user_id}", response_model=List[MessageResponse])
async def get_conversation_messages(
    user_id: UUID,
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=100),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Obtener mensajes de una conversación (y marcarlos como leídos).
    La página 1 trae los más recientes; dentro de cada página van en orden cronológico."""

    other_user = (await db.execute(select(User).where(User.id == user_id))).scalar_one_or_none()
    if not other_user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Usuario no encontrado")

    messages = (await db.execute(
        select(Message)
        .where(_between(current_user.id, user_id), _visible_to(current_user.id))
        .options(*_with_users())
        .order_by(Message.created_at.desc())
        .offset((page - 1) * limit)
        .limit(limit)
    )).scalars().all()

    await db.execute(
        update(Message)
        .where(
            Message.sender_id == user_id,
            Message.receiver_id == current_user.id,
            Message.is_read == False,
        )
        .values(is_read=True, read_at=_now())
        .execution_options(synchronize_session=False)
    )
    await db.commit()

    return [_message_response(m) for m in reversed(messages)]


@router.post("/send", response_model=MessageResponse)
async def send_message(
    message_data: MessageCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Enviar un nuevo mensaje"""

    if message_data.receiver_id == current_user.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No puedes enviarte mensajes a ti mismo")

    receiver = (await db.execute(
        select(User).where(User.id == message_data.receiver_id, User.is_active == True)
    )).scalar_one_or_none()
    if not receiver:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Usuario receptor no encontrado")

    # Si el mensaje es de un intercambio, ambos deben participar en él
    if message_data.exchange_id:
        exchange = (await db.execute(
            select(Exchange).where(Exchange.id == message_data.exchange_id)
        )).scalar_one_or_none()
        participants = {exchange.requester_id, exchange.owner_id} if exchange else set()
        if participants != {current_user.id, receiver.id}:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No participas en ese intercambio"
            )

    # Los usuarios solo pueden enviar mensajes de texto o imagen
    message_type = message_data.message_type
    if message_type not in (MessageType.TEXT, MessageType.IMAGE):
        message_type = MessageType.TEXT

    new_message = Message(
        content=message_data.content,
        message_type=message_type,
        sender_id=current_user.id,
        receiver_id=receiver.id,
        exchange_id=message_data.exchange_id,
        message_metadata=json.dumps(message_data.metadata) if message_data.metadata else None,
    )
    db.add(new_message)
    await db.commit()

    message = (await db.execute(
        select(Message).where(Message.id == new_message.id).options(*_with_users())
    )).scalar_one()
    return _message_response(message)


@router.put("/mark-read", response_model=dict)
async def mark_messages_as_read(
    request: MarkMessagesReadRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Marcar mensajes como leídos"""

    conditions = [Message.receiver_id == current_user.id, Message.is_read == False]
    if request.message_ids:
        conditions.append(Message.id.in_(request.message_ids))
    elif request.conversation_with:
        conditions.append(Message.sender_id == request.conversation_with)

    result = await db.execute(
        update(Message)
        .where(*conditions)
        .values(is_read=True, read_at=_now())
        .execution_options(synchronize_session=False)
    )
    await db.commit()
    marked_count = result.rowcount or 0

    return {
        "message": f"{marked_count} mensajes marcados como leídos",
        "marked_count": marked_count
    }


@router.get("/search", response_model=MessageSearchResponse)
async def search_messages(
    search_params: MessageSearchParams = Depends(),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Buscar mensajes"""

    conditions = [_visible_to(current_user.id)]
    if search_params.query:
        conditions.append(Message.content.ilike(f"%{search_params.query}%"))
    if search_params.conversation_with:
        conditions.append(_between(current_user.id, search_params.conversation_with))
    if search_params.exchange_id:
        conditions.append(Message.exchange_id == search_params.exchange_id)
    if search_params.message_type:
        conditions.append(Message.message_type == search_params.message_type)
    if search_params.unread_only:
        conditions.extend([Message.receiver_id == current_user.id, Message.is_read == False])
    if search_params.created_after:
        conditions.append(Message.created_at >= search_params.created_after)
    if search_params.created_before:
        conditions.append(Message.created_at <= search_params.created_before)

    column = Message.updated_at if search_params.sort_by == "updated_at" else Message.created_at
    order = column.asc() if search_params.sort_order == "asc" else column.desc()

    total = (await db.execute(select(func.count(Message.id)).where(*conditions))).scalar() or 0
    messages = (await db.execute(
        select(Message)
        .where(*conditions)
        .options(*_with_users())
        .order_by(order)
        .offset((search_params.page - 1) * search_params.page_size)
        .limit(search_params.page_size)
    )).scalars().all()

    total_pages = (total + search_params.page_size - 1) // search_params.page_size
    return MessageSearchResponse(
        messages=[_list_item(m) for m in messages],
        total=total,
        page=search_params.page,
        page_size=search_params.page_size,
        total_pages=total_pages,
        has_next=search_params.page < total_pages,
        has_prev=search_params.page > 1,
        search_query=search_params.query,
    )


@router.get("/stats", response_model=UserMessageStats)
async def get_user_message_stats(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Obtener estadísticas de mensajes del usuario"""

    messages = (await db.execute(
        select(Message).where(
            or_(Message.sender_id == current_user.id, Message.receiver_id == current_user.id)
        )
    )).scalars().all()

    now = _now()

    def since(delta: timedelta) -> int:
        limit = now - delta
        return sum(
            1 for m in messages
            if m.created_at and (m.created_at if m.created_at.tzinfo else m.created_at.replace(tzinfo=timezone.utc)) >= limit
        )

    def by_type(message_type: MessageType) -> int:
        return sum(1 for m in messages if m.message_type == message_type)

    others = {m.receiver_id if m.sender_id == current_user.id else m.sender_id for m in messages}

    return UserMessageStats(
        total_messages_sent=sum(1 for m in messages if m.sender_id == current_user.id),
        total_messages_received=sum(1 for m in messages if m.receiver_id == current_user.id),
        total_conversations=len(others),
        unread_messages=sum(1 for m in messages if m.receiver_id == current_user.id and not m.is_read),
        text_messages=by_type(MessageType.TEXT),
        image_messages=by_type(MessageType.IMAGE),
        system_messages=by_type(MessageType.SYSTEM) + by_type(MessageType.EXCHANGE_UPDATE),
        messages_today=since(timedelta(days=1)),
        messages_this_week=since(timedelta(days=7)),
        messages_this_month=since(timedelta(days=30)),
        average_response_time_minutes=None,
    )
