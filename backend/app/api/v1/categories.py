from fastapi import APIRouter, Depends, HTTPException, status, Query
from fastapi.responses import Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload
from typing import Optional, List
from uuid import UUID
from datetime import datetime, timedelta, timezone
from collections import Counter
from slugify import slugify
import csv
import io
import json

from app.core.database import get_db
from app.core.dependencies import get_optional_current_user, require_admin
from app.models.user import User
from app.models.category import Category
from app.models.item import Item, ItemStatus
from app.models.exchange import Exchange, ExchangeStatus
from app.schemas.category import (
    CategoryCreate,
    CategoryUpdate,
    CategoryResponse,
    CategoryListItem,
    PopularCategory,
    CategoryStats,
    CategoryDetailResponse,
    CategorySearchParams,
    CategorySearchResponse,
    CategoryReorderRequest,
    DefaultCategoriesImport,
    ImportResponse,
    CategorySlugCheck,
    SlugAvailabilityResponse,
    CategoryHierarchy,
)

router = APIRouter()


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _list_item(cat: Category) -> CategoryListItem:
    return CategoryListItem(
        id=cat.id,
        name=cat.name,
        slug=cat.slug,
        icon=cat.icon,
        color=cat.color,
        image_url=cat.image_url,
        item_count=cat.items_count or 0,
        is_active=cat.is_active,
        sort_order=cat.sort_order,
    )


def _response(cat: Category) -> dict:
    return {
        "id": cat.id,
        "name": cat.name,
        "slug": cat.slug,
        "description": cat.description,
        "icon": cat.icon,
        "color": cat.color,
        "image_url": cat.image_url,
        "is_active": cat.is_active,
        "sort_order": cat.sort_order,
        "item_count": cat.items_count or 0,
        "created_at": cat.created_at,
        "updated_at": cat.updated_at,
    }


async def _get_category(db: AsyncSession, category_id: UUID) -> Category:
    category = (await db.execute(select(Category).where(Category.id == category_id))).scalar_one_or_none()
    if not category:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Categoría no encontrada")
    return category


async def _unique_slug(db: AsyncSession, name: str, exclude_id: Optional[UUID] = None) -> tuple[str, bool]:
    """Devuelve (slug sugerido, si el slug base estaba libre)."""
    base = slugify(name) or "categoria"
    stmt = select(Category.slug).where(Category.slug.like(f"{base}%"))
    if exclude_id:
        stmt = stmt.where(Category.id != exclude_id)
    taken = set((await db.execute(stmt)).scalars().all())
    if base not in taken:
        return base, True
    i = 2
    while f"{base}-{i}" in taken:
        i += 1
    return f"{base}-{i}", False


async def _name_taken(db: AsyncSession, name: str, exclude_id: Optional[UUID] = None) -> bool:
    stmt = select(Category.id).where(func.lower(Category.name) == name.lower())
    if exclude_id:
        stmt = stmt.where(Category.id != exclude_id)
    return (await db.execute(stmt)).first() is not None


@router.get("/", response_model=CategorySearchResponse)
async def get_categories(
    search_params: CategorySearchParams = Depends(),
    db: AsyncSession = Depends(get_db)
):
    """Obtener lista de categorías"""

    conditions = [Category.is_active == (search_params.is_active if search_params.is_active is not None else True)]
    if search_params.query:
        term = f"%{search_params.query}%"
        conditions.append(Category.name.ilike(term) | Category.description.ilike(term))
    if search_params.has_items:
        conditions.append(Category.items_count > 0)

    total = (await db.execute(select(func.count(Category.id)).where(*conditions))).scalar() or 0

    columns = {
        "name": Category.name,
        "item_count": Category.items_count,
        "created_at": Category.created_at,
        "sort_order": Category.sort_order,
    }
    column = columns.get(search_params.sort_by or "name", Category.name)
    order = column.desc() if search_params.sort_order == "desc" else column.asc()

    categories = (await db.execute(
        select(Category)
        .where(*conditions)
        .order_by(order, Category.name.asc())
        .offset((search_params.page - 1) * search_params.page_size)
        .limit(search_params.page_size)
    )).scalars().all()
    total_pages = (total + search_params.page_size - 1) // search_params.page_size

    return CategorySearchResponse(
        categories=[_list_item(c) for c in categories],
        total=total,
        page=search_params.page,
        page_size=search_params.page_size,
        total_pages=total_pages,
        has_next=search_params.page < total_pages,
        has_prev=search_params.page > 1,
    )


@router.get("/popular", response_model=List[PopularCategory])
async def get_popular_categories(
    limit: int = Query(10, ge=1, le=50),
    db: AsyncSession = Depends(get_db)
):
    """Categorías con más ítems disponibles, con los agregados en los últimos 30 días"""

    since = _now() - timedelta(days=30)
    recent = (
        select(Item.category_id, func.count(Item.id).label("recent"))
        .where(Item.created_at >= since, Item.is_active == True)
        .group_by(Item.category_id)
        .subquery()
    )
    rows = (await db.execute(
        select(Category, func.coalesce(recent.c.recent, 0))
        .outerjoin(recent, recent.c.category_id == Category.id)
        .where(Category.is_active == True, Category.items_count > 0)
        .order_by(Category.items_count.desc())
        .limit(limit)
    )).all()

    return [
        PopularCategory(
            id=cat.id,
            name=cat.name,
            slug=cat.slug,
            icon=cat.icon,
            color=cat.color,
            image_url=cat.image_url,
            item_count=cat.items_count or 0,
            recent_items_count=recent_count,
        )
        for cat, recent_count in rows
    ]


@router.get("/hierarchy", response_model=List[CategoryHierarchy])
async def get_category_hierarchy(db: AsyncSession = Depends(get_db)):
    """Las categorías no tienen subcategorías: se devuelven todas en el primer nivel"""

    categories = (await db.execute(
        select(Category).where(Category.is_active == True).order_by(Category.sort_order, Category.name)
    )).scalars().all()
    return [
        CategoryHierarchy(
            id=c.id, name=c.name, slug=c.slug, icon=c.icon, color=c.color,
            item_count=c.items_count or 0, children=[], level=0,
        )
        for c in categories
    ]


@router.post("/check-slug", response_model=SlugAvailabilityResponse)
async def check_slug_availability(
    slug_check: CategorySlugCheck,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db)
):
    """Sugerir un slug disponible a partir del nombre"""

    slug, available = await _unique_slug(db, slug_check.name, slug_check.exclude_id)
    return SlugAvailabilityResponse(
        available=available,
        suggested_slug=slug,
        message="Slug disponible" if available else "El slug ya existe; se sugiere una alternativa",
    )


@router.post("/reorder")
async def reorder_categories(
    reorder_data: CategoryReorderRequest,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db)
):
    """Reordenar categorías (solo administradores)"""

    orders = {}
    for entry in reorder_data.category_orders:
        try:
            orders[UUID(str(entry["id"]))] = entry["sort_order"]
        except (KeyError, ValueError):
            continue
    if orders:
        categories = (await db.execute(select(Category).where(Category.id.in_(orders.keys())))).scalars().all()
        for category in categories:
            category.sort_order = orders[category.id]
        await db.commit()

    return {"message": "Orden de categorías actualizado"}


@router.post("/import-defaults", response_model=ImportResponse)
async def import_default_categories(
    import_data: DefaultCategoriesImport,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db)
):
    """Importar las categorías por defecto (solo administradores)"""

    defaults = Category.get_default_categories()
    if import_data.categories_to_import:
        wanted = {name.lower() for name in import_data.categories_to_import}
        defaults = [d for d in defaults if d["name"].lower() in wanted]

    existing = {
        c.slug: c for c in (await db.execute(
            select(Category).where(Category.slug.in_([d["slug"] for d in defaults]))
        )).scalars().all()
    }

    imported: list = []
    skipped = 0
    for data in defaults:
        category = existing.get(data["slug"])
        if category and not import_data.overwrite_existing:
            skipped += 1
            continue
        if category:
            for field, value in data.items():
                setattr(category, field, value)
        else:
            category = Category(**data)
            db.add(category)
        imported.append(category)

    await db.commit()

    return ImportResponse(
        success=True,
        message=f"Importación completada: {len(imported)} importadas, {skipped} omitidas.",
        imported_count=len(imported),
        skipped_count=skipped,
        imported_categories=[_list_item(c) for c in imported],
    )


@router.get("/export/{format}")
async def export_categories(
    format: str,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db)
):
    """Exportar categorías activas como archivo JSON o CSV (solo administradores)"""

    if format not in ("json", "csv"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Formato de exportación no válido (json o csv)")

    categories = (await db.execute(
        select(Category).where(Category.is_active == True).order_by(Category.sort_order, Category.name)
    )).scalars().all()
    rows = [
        {
            "id": str(c.id),
            "name": c.name,
            "slug": c.slug,
            "description": c.description,
            "icon": c.icon,
            "color": c.color,
            "sort_order": c.sort_order,
            "item_count": c.items_count or 0,
            "is_active": c.is_active,
            "created_at": c.created_at.isoformat() if c.created_at else None,
        }
        for c in categories
    ]

    stamp = _now().strftime("%Y%m%d_%H%M%S")
    if format == "csv":
        buffer = io.StringIO()
        writer = csv.DictWriter(buffer, fieldnames=list(rows[0].keys()) if rows else ["id", "name", "slug"])
        writer.writeheader()
        writer.writerows(rows)
        content, media_type, ext = buffer.getvalue(), "text/csv", "csv"
    else:
        content, media_type, ext = json.dumps(rows, ensure_ascii=False, indent=2), "application/json", "json"

    return Response(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="categories_{stamp}.{ext}"'},
    )


@router.get("/{category_id}", response_model=CategoryDetailResponse)
async def get_category(
    category_id: UUID,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Obtener detalles y estadísticas de una categoría"""

    category = await _get_category(db, category_id)
    if not category.is_active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Categoría no encontrada")

    items = (await db.execute(
        select(Item)
        .where(Item.category_id == category_id, Item.is_active == True)
        .options(selectinload(Item.images), selectinload(Item.owner))
        .order_by(Item.created_at.desc())
    )).scalars().all()
    available = [i for i in items if i.status == ItemStatus.AVAILABLE]
    values = [i.estimated_value for i in available if i.estimated_value is not None]
    week_ago = _now() - timedelta(days=7)

    def aware(dt):
        return dt.replace(tzinfo=timezone.utc) if dt and dt.tzinfo is None else dt

    exchange_counts = dict((await db.execute(
        select(Exchange.status, func.count(Exchange.id))
        .join(Item, Exchange.requested_item_id == Item.id)
        .where(Item.category_id == category_id)
        .group_by(Exchange.status)
    )).all())
    conditions = Counter(i.condition.value for i in available if i.condition)

    stats = CategoryStats(
        total_items=len(items),
        active_items=len(available),
        completed_exchanges=exchange_counts.get(ExchangeStatus.COMPLETED, 0),
        pending_exchanges=exchange_counts.get(ExchangeStatus.PENDING, 0),
        average_item_value=round(sum(values) / len(values), 2) if values else None,
        most_common_condition=conditions.most_common(1)[0][0] if conditions else None,
        recent_activity=sum(1 for i in items if i.created_at and aware(i.created_at) >= week_ago),
    )

    recent_items = [
        {
            "id": str(i.id),
            "title": i.title,
            "condition": i.condition.value if i.condition else None,
            "estimated_value": i.estimated_value,
            "primary_image_url": i.main_image_url,
            "owner_username": i.owner.username if i.owner else None,
            "created_at": i.created_at.isoformat() if i.created_at else None,
        }
        for i in available[:6]
    ]

    return CategoryDetailResponse(**_response(category), stats=stats, recent_items=recent_items)


@router.post("/", response_model=CategoryResponse)
async def create_category(
    category_data: CategoryCreate,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db)
):
    """Crear una nueva categoría (solo administradores)"""

    if await _name_taken(db, category_data.name):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Ya existe una categoría con ese nombre")

    slug, _ = await _unique_slug(db, category_data.name)
    category = Category(**category_data.dict(), slug=slug)
    db.add(category)
    await db.commit()
    await db.refresh(category)

    return _response(category)


@router.put("/{category_id}", response_model=CategoryResponse)
async def update_category(
    category_update: CategoryUpdate,
    category_id: UUID,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db)
):
    """Actualizar una categoría existente (solo administradores)"""

    category = await _get_category(db, category_id)
    data = category_update.dict(exclude_unset=True)

    if data.get("name") and data["name"] != category.name:
        if await _name_taken(db, data["name"], exclude_id=category_id):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Ya existe una categoría con ese nombre")

    for field, value in data.items():
        setattr(category, field, value)
    await db.commit()
    await db.refresh(category)

    return _response(category)


@router.delete("/{category_id}")
async def delete_category(
    category_id: UUID,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db)
):
    """Desactivar una categoría sin ítems activos (solo administradores)"""

    category = await _get_category(db, category_id)
    active_items = (await db.execute(
        select(func.count(Item.id)).where(
            Item.category_id == category_id,
            Item.is_active == True,
            Item.status.in_([ItemStatus.AVAILABLE, ItemStatus.RESERVED]),
        )
    )).scalar() or 0
    if active_items:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"No se puede eliminar una categoría con {active_items} ítems activos"
        )

    category.is_active = False
    await db.commit()

    return {"message": "Categoría eliminada exitosamente"}
