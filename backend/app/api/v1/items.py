from fastapi import APIRouter, Depends, HTTPException, status, Query, UploadFile, File, Form
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, update
from sqlalchemy.orm import selectinload
from typing import Optional, List
from uuid import UUID
import os
import shutil
from datetime import datetime, timezone
import json
from PIL import Image

from app.core.database import get_db
from app.core.dependencies import (
    get_current_user, 
    get_current_active_user,
    get_optional_current_user,
    validate_uuid
)
from app.core.config import settings
from app.models.user import User
from app.models.item import Item, ItemStatus, ItemCondition
from app.models.item_image import ItemImage
from app.models.category import Category
from app.models.exchange import Exchange, ExchangeStatus
from app.schemas.item import (
    ItemCreate,
    ItemUpdate,
    ItemResponse,
    ItemListItem,
    ItemSearchParams,
    ItemSearchResponse,
    ItemInterestRequest,
    ItemInterestResponse,
    ItemReportRequest,
    ItemFavoriteResponse,
    ItemImageUploadResponse,
    ItemImageReorderRequest,
    ItemImageUpdate,
    ItemStatusUpdate,
    ItemDuplicateRequest,
    RelatedItemsResponse,
    ItemStats
)

router = APIRouter()


def save_item_image(file: UploadFile, item_id: UUID) -> tuple[str, dict]:
    """Guardar imagen de ítem y retornar URL y metadatos"""
    
    # Crear directorio de ítems si no existe
    items_dir = os.path.join(settings.UPLOAD_DIR, "items")
    os.makedirs(items_dir, exist_ok=True)
    
    # Generar nombre único para el archivo
    file_extension = os.path.splitext(file.filename)[1].lower()
    filename = f"{item_id}_{datetime.utcnow().timestamp()}{file_extension}"
    file_path = os.path.join(items_dir, filename)
    
    # Guardar archivo
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    
    # Obtener dimensiones de la imagen
    try:
        with Image.open(file_path) as img:
            width, height = img.size
    except Exception:
        width, height = None, None
    
    # Obtener tamaño del archivo
    file_size = os.path.getsize(file_path)
    
    url = f"/uploads/items/{filename}"
    metadata = {
        "width": width,
        "height": height,
        "file_size": file_size,
        "original_filename": file.filename
    }
    
    return url, metadata


@router.post("/", response_model=ItemResponse)
async def create_item(
    item_data: ItemCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Crear un nuevo ítem"""
    
    # Verificar que la categoría existe
    category_query = select(Category).filter(
        Category.id == item_data.category_id,
        Category.is_active == True
    )
    result = await db.execute(category_query)
    category = result.scalar_one_or_none()
    
    if not category:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Categoría no encontrada"
        )
    
    # Mapear datos del esquema al modelo
    item_dict = item_data.dict()
    
    # Mapear ubicación de city, state, country a location_description
    location_parts = []
    if item_dict.get('city'):
        location_parts.append(item_dict['city'])
    if item_dict.get('state'):
        location_parts.append(item_dict['state'])
    if item_dict.get('country'):
        location_parts.append(item_dict['country'])
    
    # Crear el ítem con campos mapeados
    new_item = Item(
        title=item_dict['title'],
        description=item_dict['description'],
        category_id=item_dict['category_id'],
        condition=item_dict['condition'],
        estimated_value=item_dict.get('estimated_value'),
        location_description=', '.join(location_parts) if location_parts else item_dict.get('location_description'),
        latitude=item_dict.get('latitude'),
        longitude=item_dict.get('longitude'),
        allow_partial_exchange=item_dict.get('accepts_cash_difference', False),
        exchange_preferences=item_dict.get('exchange_preferences'),
        owner_id=current_user.id,
        status=ItemStatus.AVAILABLE
    )
    
    db.add(new_item)
    await db.commit()
    await db.refresh(new_item)
    
    # Actualizar contador de ítems en la categoría
    await category.update_items_count(db)
    await db.commit()
    
    return item_response(await _get_item(db, new_item.id))


@router.get("/", response_model=ItemSearchResponse)
async def search_items(
    search_params: ItemSearchParams = Depends(),
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Buscar ítems"""
    
    filters = [Item.status == ItemStatus.AVAILABLE, Item.is_active == True]
    
    # Filtrar por consulta de texto
    if search_params.query:
        search_term = f"%{search_params.query}%"
        filters.append(Item.title.ilike(search_term) | Item.description.ilike(search_term))
    
    # Filtrar por categoría y condición
    if search_params.category_id:
        filters.append(Item.category_id == search_params.category_id)
    if search_params.condition:
        filters.append(Item.condition == search_params.condition)
    
    # Filtrar por rango de valor
    if search_params.min_value:
        filters.append(Item.estimated_value >= search_params.min_value)
    if search_params.max_value:
        filters.append(Item.estimated_value <= search_params.max_value)
    
    # Filtrar por ubicación (el ítem guarda "ciudad, estado, país" en location_description)
    for place in (search_params.city, search_params.state, search_params.country):
        if place:
            filters.append(Item.location_description.ilike(f"%{place}%"))
    
    # Filtrar por diferencia en efectivo / intercambio parcial
    if search_params.accepts_cash_difference is not None:
        filters.append(Item.allow_partial_exchange == search_params.accepts_cash_difference)
    
    # Filtrar por fechas
    if search_params.created_after:
        filters.append(Item.created_at >= search_params.created_after)
    if search_params.created_before:
        filters.append(Item.created_at <= search_params.created_before)
    
    # Excluir ítems del usuario actual si está autenticado
    if current_user:
        filters.append(Item.owner_id != current_user.id)
    
    query = (
        select(Item, User.username, User.reputation_score, User.city, User.state,
               Category.name, Category.icon, Category.color)
        .join(User, Item.owner_id == User.id)
        .join(Category, Item.category_id == Category.id)
        .where(*filters)
    )
    count_query = (
        select(func.count(Item.id))
        .join(User, Item.owner_id == User.id)
        .join(Category, Item.category_id == Category.id)
        .where(*filters)
    )
    
    total_result = await db.execute(count_query)
    total = total_result.scalar()
    
    # Ordenamiento
    if search_params.sort_by == "title":
        if search_params.sort_order == "desc":
            query = query.order_by(Item.title.desc())
        else:
            query = query.order_by(Item.title.asc())
    elif search_params.sort_by == "estimated_value":
        if search_params.sort_order == "desc":
            query = query.order_by(Item.estimated_value.desc().nulls_last())
        else:
            query = query.order_by(Item.estimated_value.asc().nulls_last())
    elif search_params.sort_by == "view_count":
        if search_params.sort_order == "desc":
            query = query.order_by(Item.views_count.desc())
        else:
            query = query.order_by(Item.views_count.asc())
    elif search_params.sort_by == "updated_at":
        if search_params.sort_order == "desc":
            query = query.order_by(Item.updated_at.desc())
        else:
            query = query.order_by(Item.updated_at.asc())
    else:  # created_at por defecto
        if search_params.sort_order == "desc":
            query = query.order_by(Item.created_at.desc())
        else:
            query = query.order_by(Item.created_at.asc())
    
    # Paginación
    offset = (search_params.page - 1) * search_params.page_size
    items_query = query.offset(offset).limit(search_params.page_size)
    items_result = await db.execute(items_query)
    raw_items = items_result.all()
    
    # Procesar los resultados para crear objetos ItemListItem
    items = []
    for row in raw_items:
        item, username, reputation_score, city, state, category_name, category_icon, category_color = row
        
        # Obtener imagen principal
        primary_image_query = select(ItemImage.image_url).filter(
            ItemImage.item_id == item.id,
            ItemImage.is_primary == True
        ).limit(1)
        primary_image_result = await db.execute(primary_image_query)
        primary_image_url = primary_image_result.scalar()
        
        item_data = ItemListItem(
            id=item.id,
            title=item.title,
            condition=item.condition,
            estimated_value=item.estimated_value,
            city=city,
            state=state,
            status=item.status,
            view_count=item.views_count,
            interest_count=item.favorites_count,
            created_at=item.created_at,
            primary_image_url=primary_image_url,
            owner_username=username,
            owner_rating=reputation_score,
            category_name=category_name,
            category_icon=category_icon,
            category_color=category_color,
            condition_display=item.condition.value.replace('_', ' ').title(),
            status_display=item.status.value.replace('_', ' ').title()
        )
        items.append(item_data)
    
    # Calcular páginas
    total_pages = (total + search_params.page_size - 1) // search_params.page_size
    
    # Obtener categorías sugeridas basadas en la búsqueda
    suggested_categories = []
    if search_params.query:
        categories_query = select(Category).filter(
            Category.name.ilike(f"%{search_params.query}%"),
            Category.is_active == True
        ).limit(5)
        categories_result = await db.execute(categories_query)
        categories = categories_result.scalars().all()
        suggested_categories = [{
            "id": str(cat.id),
            "name": cat.name,
            "item_count": cat.item_count
        } for cat in categories]
    
    # Obtener ciudades cercanas
    nearby_cities = []
    if search_params.city:
        cities = (await db.execute(
            select(User.city)
            .join(Item, Item.owner_id == User.id)
            .where(
                User.city.ilike(f"%{search_params.city}%"),
                User.city.isnot(None),
                Item.status == ItemStatus.AVAILABLE,
                Item.is_active == True,
            )
            .distinct()
            .limit(5)
        )).all()
        nearby_cities = [city[0] for city in cities if city[0]]
    
    return ItemSearchResponse(
        items=items,
        total=total,
        page=search_params.page,
        page_size=search_params.page_size,
        total_pages=total_pages,
        has_next=search_params.page < total_pages,
        has_prev=search_params.page > 1,
        search_params=search_params.dict(),
        suggested_categories=suggested_categories,
        nearby_cities=nearby_cities
    )


ACTIVE_EXCHANGE_STATUSES = [
    ExchangeStatus.PENDING,
    ExchangeStatus.ACCEPTED,
    ExchangeStatus.COUNTER_OFFERED,
    ExchangeStatus.CONFIRMED,
    ExchangeStatus.IN_PROGRESS,
]


def _item_options():
    return (
        selectinload(Item.owner),
        selectinload(Item.category),
        selectinload(Item.images),
    )


async def _get_item(db: AsyncSession, item_id: UUID, owner_id: Optional[UUID] = None) -> Item:
    """Cargar un ítem con owner, categoría e imágenes. 404 si no existe
    (o si se indica owner_id y no le pertenece)."""
    stmt = select(Item).where(Item.id == item_id).options(*_item_options())
    if owner_id is not None:
        stmt = stmt.where(Item.owner_id == owner_id)
    item = (await db.execute(stmt)).scalar_one_or_none()
    if not item:
        detail = "Ítem no encontrado o no tienes permisos" if owner_id else "Ítem no encontrado"
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=detail)
    return item


def _image_response(image: ItemImage) -> dict:
    return {
        "id": image.id,
        "url": image.image_url,
        "original_filename": image.original_filename or "",
        "file_size": image.file_size or 0,
        "width": image.width,
        "height": image.height,
        "is_primary": image.is_primary,
        "sort_order": image.sort_order,
        "alt_text": image.alt_text,
        "created_at": image.created_at,
    }


def _image_upload_response(image: ItemImage) -> ItemImageUploadResponse:
    return ItemImageUploadResponse(
        id=image.id,
        url=image.image_url,
        thumbnail_url=image.get_thumbnail_url(),
        original_filename=image.original_filename or "",
        file_size=image.file_size or 0,
        width=image.width or 0,
        height=image.height or 0,
        is_primary=image.is_primary,
        sort_order=image.sort_order,
    )


def item_response(item: Item) -> dict:
    """Respuesta ItemResponse a partir de un ítem con relaciones cargadas"""
    images = sorted(item.images or [], key=lambda img: img.sort_order)
    return {
        "id": item.id,
        "title": item.title,
        "description": item.description,
        "category_id": item.category_id,
        "condition": item.condition,
        "estimated_value": item.estimated_value,
        "owner_id": item.owner_id,
        "status": item.status,
        "slug": str(item.id),
        "view_count": item.views_count or 0,
        "interest_count": item.exchange_requests_count or 0,
        "created_at": item.created_at,
        "updated_at": item.updated_at,
        "location_description": item.location_description,
        "latitude": item.latitude,
        "longitude": item.longitude,
        "allow_partial_exchange": item.allow_partial_exchange,
        "owner": {
            "id": item.owner.id,
            "username": item.owner.username,
            "reputation_score": item.owner.reputation_score,
            "avatar_url": item.owner.avatar_url,
        } if item.owner else {},
        "category": {
            "id": item.category.id,
            "name": item.category.name,
            "slug": item.category.slug,
        } if item.category else {},
        "images": [_image_response(img) for img in images],
        "condition_display": item.condition_display,
        "status_display": item.status_display,
    }


def item_list_item(item: Item) -> ItemListItem:
    """ItemListItem a partir de un ítem con owner, categoría e imágenes cargados"""
    owner = item.owner
    category = item.category
    return ItemListItem(
        id=item.id,
        title=item.title,
        condition=item.condition,
        estimated_value=item.estimated_value,
        city=owner.city if owner else None,
        state=owner.state if owner else None,
        status=item.status,
        view_count=item.views_count or 0,
        interest_count=item.favorites_count or 0,
        created_at=item.created_at,
        primary_image_url=item.main_image_url,
        owner_username=owner.username if owner else "Usuario",
        owner_rating=owner.reputation_score if owner else 0.0,
        category_name=category.name if category else "General",
        category_icon=category.icon if category else None,
        category_color=category.color if category else None,
        distance_km=None,
        condition_display=item.condition_display,
        status_display=item.status_display,
    )


def _location_from(city: Optional[str], state: Optional[str], country: Optional[str]) -> Optional[str]:
    parts = [p for p in (city, state, country) if p]
    return ", ".join(parts) if parts else None


@router.get("/{item_id}", response_model=ItemResponse)
async def get_item(
    item_id: UUID,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Obtener detalles de un ítem"""

    item = await _get_item(db, item_id)
    is_owner = current_user is not None and current_user.id == item.owner_id

    # Solo el propietario ve ítems no disponibles o desactivados
    if not is_owner and (item.status != ItemStatus.AVAILABLE or not item.is_active):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ítem no disponible"
        )

    # Incrementar contador de vistas (solo si no es el propietario)
    if not is_owner:
        item.views_count = (item.views_count or 0) + 1
        item.last_viewed_at = datetime.now(timezone.utc)
        await db.commit()
        item = await _get_item(db, item_id)

    return item_response(item)


@router.put("/{item_id}", response_model=ItemResponse)
async def update_item(
    item_update: ItemUpdate,
    item_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Actualizar un ítem"""

    item = await _get_item(db, item_id, owner_id=current_user.id)
    data = item_update.dict(exclude_unset=True)

    # Verificar que la nueva categoría existe (si se está cambiando)
    if data.get("category_id") and data["category_id"] != item.category_id:
        category = (await db.execute(select(Category).where(
            Category.id == data["category_id"],
            Category.is_active == True
        ))).scalar_one_or_none()
        if not category:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Categoría no encontrada"
            )

    # Campos que existen tal cual en el modelo
    for field in ("title", "description", "category_id", "condition", "estimated_value",
                  "latitude", "longitude", "exchange_preferences"):
        if field in data:
            value = data[field]
            if field == "estimated_value" and value is not None:
                value = float(value)
            setattr(item, field, value)

    # Campos con otro nombre o formato en el modelo
    if any(k in data for k in ("city", "state", "country")):
        item.location_description = _location_from(data.get("city"), data.get("state"), data.get("country"))
    if "accepts_cash_difference" in data:
        item.allow_partial_exchange = bool(data["accepts_cash_difference"])
    if "preferred_categories" in data:
        prefs = data["preferred_categories"]
        item.preferred_categories = json.dumps([str(c) for c in prefs]) if prefs else None
    if "is_available_for_exchange" in data:
        item.status = ItemStatus.AVAILABLE if data["is_available_for_exchange"] else ItemStatus.INACTIVE

    await db.commit()
    return item_response(await _get_item(db, item_id))


@router.delete("/{item_id}")
async def delete_item(
    item_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Eliminar un ítem (desactivarlo)"""

    item = await _get_item(db, item_id, owner_id=current_user.id)

    # Verificar que no hay intercambios activos
    active_exchanges = (await db.execute(
        select(func.count(Exchange.id)).where(
            (Exchange.requested_item_id == item_id) | (Exchange.offered_item_id == item_id),
            Exchange.status.in_(ACTIVE_EXCHANGE_STATUSES)
        )
    )).scalar() or 0

    if active_exchanges > 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No se puede eliminar un ítem con intercambios activos"
        )

    item.status = ItemStatus.INACTIVE
    item.is_active = False
    await db.commit()

    return {"message": "Ítem eliminado exitosamente"}


@router.post("/{item_id}/images", response_model=ItemImageUploadResponse)
async def upload_item_image(
    item_id: UUID,
    file: UploadFile = File(...),
    alt_text: Optional[str] = Form(None),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Subir imagen para un ítem"""

    await _get_item(db, item_id, owner_id=current_user.id)

    # Validar tipo y extensión del archivo
    extension = os.path.splitext(file.filename or "")[1].lower()
    allowed_exts = {f".{e.strip().lower()}" for e in settings.ALLOWED_IMAGE_EXTENSIONS.split(",")}
    if not (file.content_type or "").startswith('image/') or extension not in allowed_exts:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Solo se permiten imágenes ({', '.join(sorted(allowed_exts))})"
        )

    # Validar tamaño
    if file.size is not None and file.size > settings.MAX_FILE_SIZE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"El archivo es demasiado grande. Máximo {settings.MAX_FILE_SIZE // 1024 // 1024}MB"
        )

    # Verificar límite de imágenes por ítem
    current_images = (await db.execute(
        select(func.count(ItemImage.id)).where(ItemImage.item_id == item_id)
    )).scalar() or 0
    if current_images >= 10:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Máximo 10 imágenes por ítem"
        )

    try:
        url, metadata = save_item_image(file, item_id)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error al guardar la imagen"
        )

    item_image = ItemImage(
        item_id=item_id,
        image_url=url,
        original_filename=metadata["original_filename"],
        file_size=metadata["file_size"],
        width=metadata["width"],
        height=metadata["height"],
        is_primary=current_images == 0,
        sort_order=current_images,
        alt_text=alt_text
    )
    db.add(item_image)
    await db.commit()
    await db.refresh(item_image)

    return _image_upload_response(item_image)


async def _get_item_image(db: AsyncSession, item_id: UUID, image_id: UUID) -> ItemImage:
    image = (await db.execute(select(ItemImage).where(
        ItemImage.id == image_id,
        ItemImage.item_id == item_id
    ))).scalar_one_or_none()
    if not image:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Imagen no encontrada"
        )
    return image


@router.put("/{item_id}/images/{image_id}", response_model=ItemImageUploadResponse)
async def update_item_image(
    image_update: ItemImageUpdate,
    item_id: UUID,
    image_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Actualizar información de una imagen"""

    await _get_item(db, item_id, owner_id=current_user.id)
    image = await _get_item_image(db, item_id, image_id)

    if image_update.alt_text is not None:
        image.alt_text = image_update.alt_text

    if image_update.is_primary:
        # Desmarcar las demás y marcar esta
        await db.execute(
            update(ItemImage)
            .where(ItemImage.item_id == item_id, ItemImage.id != image_id)
            .values(is_primary=False)
            .execution_options(synchronize_session=False)
        )
        image.is_primary = True

    await db.commit()
    await db.refresh(image)

    return _image_upload_response(image)


@router.delete("/{item_id}/images/{image_id}")
async def delete_item_image(
    item_id: UUID,
    image_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Eliminar una imagen de un ítem"""

    await _get_item(db, item_id, owner_id=current_user.id)
    image = await _get_item_image(db, item_id, image_id)
    was_primary = image.is_primary

    # Eliminar el archivo físico solo si ningún otro ítem (p. ej. un duplicado) lo usa
    shared = (await db.execute(
        select(func.count(ItemImage.id)).where(
            ItemImage.image_url == image.image_url, ItemImage.id != image.id
        )
    )).scalar() or 0
    if not shared:
        try:
            file_path = os.path.join(settings.UPLOAD_DIR, image.image_url.removeprefix('/uploads/'))
            if os.path.exists(file_path):
                os.remove(file_path)
        except Exception:
            pass  # No fallar si no se puede eliminar el archivo

    await db.delete(image)
    await db.flush()

    # Si era la imagen primaria, establecer otra como primaria
    if was_primary:
        next_image = (await db.execute(
            select(ItemImage)
            .where(ItemImage.item_id == item_id)
            .order_by(ItemImage.sort_order)
            .limit(1)
        )).scalar_one_or_none()
        if next_image:
            next_image.is_primary = True

    await db.commit()

    return {"message": "Imagen eliminada exitosamente"}


@router.post("/{item_id}/images/reorder")
async def reorder_item_images(
    reorder_data: ItemImageReorderRequest,
    item_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Reordenar imágenes de un ítem"""

    await _get_item(db, item_id, owner_id=current_user.id)

    for order_data in reorder_data.image_orders:
        try:
            image_id = UUID(str(order_data["id"]))
        except ValueError:
            continue
        await db.execute(
            update(ItemImage)
            .where(ItemImage.id == image_id, ItemImage.item_id == item_id)
            .values(sort_order=order_data["sort_order"])
            .execution_options(synchronize_session=False)
        )

    await db.commit()

    return {"message": "Orden de imágenes actualizado"}


@router.post("/{item_id}/interest", response_model=ItemInterestResponse)
async def express_interest(
    interest_data: ItemInterestRequest,
    item_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Expresar interés en un ítem"""

    item = (await db.execute(select(Item).where(
        Item.id == item_id,
        Item.status == ItemStatus.AVAILABLE,
        Item.is_active == True
    ))).scalar_one_or_none()

    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ítem no encontrado o no disponible"
        )

    if item.owner_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No puedes expresar interés en tu propio ítem"
        )

    # Verificar que los ítems propuestos existen y pertenecen al usuario
    if interest_data.proposed_items:
        user_items = (await db.execute(select(Item).where(
            Item.id.in_(interest_data.proposed_items),
            Item.owner_id == current_user.id,
            Item.status == ItemStatus.AVAILABLE,
            Item.is_active == True
        ))).scalars().all()

        if len(user_items) != len(interest_data.proposed_items):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Algunos de los ítems propuestos no son válidos"
            )

    item.favorites_count = (item.favorites_count or 0) + 1

    # TODO: Crear intercambio o mensaje según la lógica de negocio
    await db.commit()

    return ItemInterestResponse(
        success=True,
        message="Interés expresado exitosamente",
        exchange_id=None
    )


@router.post("/{item_id}/report")
async def report_item(
    report_data: ItemReportRequest,
    item_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Reportar un ítem"""

    await _get_item(db, item_id)

    # TODO: Implementar sistema de reportes
    return {
        "message": "Reporte enviado exitosamente",
        "reference_number": f"RPT-{datetime.utcnow().timestamp()}"
    }


@router.post("/{item_id}/favorite", response_model=ItemFavoriteResponse)
async def toggle_favorite(
    item_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Agregar/quitar de favoritos"""

    await _get_item(db, item_id)

    # TODO: Implementar sistema de favoritos (respuesta simulada)
    return ItemFavoriteResponse(
        is_favorite=True,
        total_favorites=1
    )


@router.get("/{item_id}/related", response_model=RelatedItemsResponse)
async def get_related_items(
    item_id: UUID,
    db: AsyncSession = Depends(get_db)
):
    """Obtener ítems relacionados"""

    item = await _get_item(db, item_id)
    available = [Item.id != item_id, Item.status == ItemStatus.AVAILABLE, Item.is_active == True]

    async def fetch(*conditions, limit: int):
        result = await db.execute(
            select(Item).where(*available, *conditions).options(*_item_options()).limit(limit)
        )
        return [item_list_item(i) for i in result.scalars().all()]

    similar_items = await fetch(Item.category_id == item.category_id, limit=6)
    same_owner_items = await fetch(Item.owner_id == item.owner_id, limit=4)
    nearby_items = []
    if item.location_description:
        nearby_items = await fetch(
            Item.location_description == item.location_description,
            Item.owner_id != item.owner_id,
            limit=4,
        )

    return RelatedItemsResponse(
        similar_items=similar_items,
        same_category_items=similar_items,
        same_owner_items=same_owner_items,
        nearby_items=nearby_items
    )


@router.get("/{item_id}/stats", response_model=ItemStats)
async def get_item_stats(
    item_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Obtener estadísticas de un ítem (solo propietario)"""

    item = await _get_item(db, item_id, owner_id=current_user.id)

    created_at = item.created_at
    if created_at.tzinfo is None:
        created_at = created_at.replace(tzinfo=timezone.utc)
    days_since_created = (datetime.now(timezone.utc) - created_at).days
    views = item.views_count or 0

    exchange_requests = (await db.execute(
        select(func.count(Exchange.id)).where(Exchange.requested_item_id == item_id)
    )).scalar() or 0

    return ItemStats(
        total_views=views,
        unique_views=views,  # Por ahora igual al total
        total_interests=item.favorites_count or 0,
        exchange_requests=exchange_requests,
        days_since_created=days_since_created,
        average_daily_views=round(views / max(days_since_created, 1), 2)
    )


@router.put("/{item_id}/status", response_model=ItemResponse)
async def update_item_status(
    status_data: ItemStatusUpdate,
    item_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Actualizar estado de un ítem"""

    item = await _get_item(db, item_id, owner_id=current_user.id)
    item.status = status_data.status
    await db.commit()

    return item_response(await _get_item(db, item_id))


@router.post("/{item_id}/duplicate", response_model=ItemResponse)
async def duplicate_item(
    duplicate_data: ItemDuplicateRequest,
    item_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Duplicar un ítem"""

    original = await _get_item(db, item_id, owner_id=current_user.id)
    suffix = duplicate_data.title_suffix or "Copia"

    new_item = Item(
        title=f"{original.title} - {suffix}",
        description=original.description,
        category_id=original.category_id,
        condition=original.condition,
        estimated_value=original.estimated_value,
        currency=original.currency,
        location_description=original.location_description,
        latitude=original.latitude,
        longitude=original.longitude,
        allow_partial_exchange=original.allow_partial_exchange,
        requires_meetup=original.requires_meetup,
        max_distance_km=original.max_distance_km,
        preferred_categories=original.preferred_categories,
        exchange_preferences=original.exchange_preferences,
        owner_id=current_user.id,
        status=ItemStatus.AVAILABLE
    )
    db.add(new_item)
    await db.flush()

    # Copiar imágenes (comparten archivo; solo se copian las referencias)
    if duplicate_data.copy_images:
        for i, orig_image in enumerate(sorted(original.images, key=lambda img: img.sort_order)):
            db.add(ItemImage(
                item_id=new_item.id,
                image_url=orig_image.image_url,
                original_filename=orig_image.original_filename,
                file_size=orig_image.file_size,
                width=orig_image.width,
                height=orig_image.height,
                is_primary=(i == 0),
                sort_order=i,
                alt_text=orig_image.alt_text
            ))

    await db.commit()
    return item_response(await _get_item(db, new_item.id))
