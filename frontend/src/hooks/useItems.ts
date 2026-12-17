'use client';

import { useState, useEffect, useCallback } from 'react';
import api from '@/lib/api';
import { errorMessage, mapItemDetail, mapListItem } from '@/lib/mappers';
import { Item } from '@/types';
import type { ItemPayload } from '@/types/api';

/** Ítems publicados por el usuario actual. */
export const useMyItems = () => {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    try {
      setError(null);
      const response = await api.users.getMyItems({ page_size: 100 });
      setItems(response.map(mapListItem));
    } catch (err) {
      setError(errorMessage(err, 'Error al cargar items'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refetch();
  }, [refetch]);

  return { items, loading, error, refetch };
};

export const useItem = (id: string) => {
  const [item, setItem] = useState<Item | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    setError(null);
    api.items
      .get(id)
      .then((response) => active && setItem(mapItemDetail(response)))
      .catch((err) => active && setError(errorMessage(err, 'Error al cargar item')))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [id]);

  return { item, loading, error };
};

/** Sube las imágenes una a una y devuelve los errores de las que fallaron. */
const uploadImages = async (itemId: string, files: File[]): Promise<string[]> => {
  const failed: string[] = [];
  for (const file of files) {
    try {
      await api.items.uploadImage(itemId, file);
    } catch (err) {
      failed.push(`${file.name}: ${errorMessage(err, 'no se pudo subir')}`);
    }
  }
  return failed;
};

/**
 * Crea (sin itemId) o actualiza un ítem y sube sus imágenes. Lanza si falla el ítem;
 * si solo fallan imágenes, el ítem queda guardado y se devuelven en imageErrors.
 */
export const useSaveItem = () => {
  const [loading, setLoading] = useState(false);

  const saveItem = async (data: ItemPayload, images: File[] = [], itemId?: string) => {
    setLoading(true);
    try {
      const saved = itemId ? await api.items.update(itemId, data) : await api.items.create(data);
      return { id: saved.id, imageErrors: await uploadImages(saved.id, images) };
    } finally {
      setLoading(false);
    }
  };

  return { saveItem, loading };
};
