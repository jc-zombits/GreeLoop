import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/mappers';
import { Category } from '@/types';

export const useCategories = () => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const response = await api.categories.list();
        setCategories(
          response.categories.map((c) => ({
            id: c.id,
            name: c.name,
            slug: c.slug,
            icon: c.icon,
            color: c.color,
            itemCount: c.item_count,
          }))
        );
      } catch (err) {
        setError(errorMessage(err, 'Error al cargar categorías'));
      } finally {
        setLoading(false);
      }
    };

    fetchCategories();
  }, []);

  return { categories, loading, error };
};
