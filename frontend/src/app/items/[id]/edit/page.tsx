'use client';

import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Package } from 'lucide-react';
import { ItemForm } from '@/components/ItemForm';
import { Button } from '@/components/ui/Button';
import { Loading } from '@/components/ui/Loading';
import { useAuth } from '@/hooks/useAuth';
import { useItem } from '@/hooks/useItems';

export default function EditItem() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loading: loadingUser } = useAuth();
  const { item, loading, error } = useItem(id);

  if (loading || loadingUser) {
    return (
      <div className="min-h-screen bg-page flex items-center justify-center">
        <Loading />
      </div>
    );
  }

  if (!item || item.ownerId !== user?.id) {
    return (
      <div className="min-h-screen bg-page flex items-center justify-center">
        <div className="text-center">
          <Package className="h-12 w-12 text-text-subtle mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-text-primary mb-2">No puedes editar este item</h2>
          <p className="text-text-secondary mb-4">{error || 'El item pertenece a otra persona.'}</p>
          <Link href="/items">
            <Button>Volver a mis items</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-page">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <Link href={`/items/${id}`} className="inline-flex items-center text-green-600 dark:text-green-400 hover:text-green-700 dark:hover:text-green-300 mb-4">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Volver al item
          </Link>
          <h1 className="text-3xl font-bold text-text-primary">Editar Item</h1>
          <p className="mt-2 text-text-secondary">Actualiza la información de tu item.</p>
        </div>
        <ItemForm
          item={item}
          cancelHref={`/items/${id}`}
          submitLabel="Guardar cambios"
          onSaved={() => router.push(`/items/${id}`)}
        />
      </div>
    </div>
  );
}
