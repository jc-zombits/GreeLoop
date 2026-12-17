"""Add post_type to community_feed_posts

Revision ID: 8c4d2e6f9a10
Revises: 7a3b1c2d4e5f
Create Date: 2026-12-17 15:30:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = '8c4d2e6f9a10'
down_revision: Union[str, Sequence[str], None] = '7a3b1c2d4e5f'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TABLE = 'community_feed_posts'
INDEX = 'ix_community_feed_posts_post_type'


def upgrade() -> None:
    # La tabla la crea create_all() al arrancar la API, no una migración: si aún
    # no existe, o ya se creó con la columna, no hay nada que hacer.
    inspector = sa.inspect(op.get_bind())
    if not inspector.has_table(TABLE):
        return
    if 'post_type' in {column['name'] for column in inspector.get_columns(TABLE)}:
        return

    post_type = postgresql.ENUM(
        'SUCCESS_STORY', 'TIP', 'GENERAL', 'QUESTION', 'ANNOUNCEMENT', name='posttype', create_type=False
    )
    post_type.create(op.get_bind(), checkfirst=True)
    op.add_column(TABLE, sa.Column('post_type', post_type, nullable=False, server_default='GENERAL'))
    op.alter_column(TABLE, 'post_type', server_default=None)
    op.create_index(INDEX, TABLE, ['post_type'])


def downgrade() -> None:
    if sa.inspect(op.get_bind()).has_table(TABLE):
        op.drop_index(INDEX, table_name=TABLE)
        op.drop_column(TABLE, 'post_type')
