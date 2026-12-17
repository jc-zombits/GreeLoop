'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { ItemForm } from '@/components/ItemForm';

export default function NewItem() {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-page">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <Link href="/items" className="inline-flex items-center text-green-600 dark:text-green-400 hover:text-green-700 dark:hover:text-green-300 mb-4">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Volver a mis items
          </Link>
          <h1 className="text-3xl font-bold text-text-primary">Publicar Nuevo Item</h1>
          <p className="mt-2 text-text-secondary">
            Completa la información de tu item para ponerlo disponible para intercambio.
          </p>
        </div>
        <ItemForm cancelHref="/items" submitLabel="Publicar Item" onSaved={(id) => router.push(`/items/${id}`)} />
      </div>
    </div>
  );
}
