"""Store safe upstream request IDs for provider accounting."""

import sqlalchemy as sa

from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("events", sa.Column("request_id", sa.String(80)))


def downgrade():
    op.drop_column("events", "request_id")
