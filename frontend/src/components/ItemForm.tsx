'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useCategories } from '@/hooks/useCategories';
import { useSaveItem } from '@/hooks/useItems';
import { FILE_UPLOAD, ITEM_CONDITIONS } from '@/lib/constants';
import { errorMessage } from '@/lib/mappers';
import type { Item } from '@/types';
import type { ApiItemCondition } from '@/types/api';

interface ItemFormProps {
  /** Si se pasa, el formulario edita ese ítem */
  item?: Item;
  cancelHref: string;
  submitLabel: string;
  onSaved: (itemId: string) => void;
}

const fieldClass = (error?: string) =>
  `w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-gray-900 bg-white ${
    error ? 'border-red-300' : 'border-gray-300'
  }`;

export function ItemForm({ item, cancelHref, submitLabel, onSaved }: ItemFormProps) {
  const { categories, loading: loadingCategories, error: categoriesError } = useCategories();
  const { saveItem, loading: saving } = useSaveItem();
  const [formData, setFormData] = useState({
    title: item?.name ?? '',
    description: item?.description ?? '',
    category_id: item?.categoryId ?? '',
    condition: (item?.conditionCode ?? '') as ApiItemCondition | '',
    estimated_value: item?.estimatedValue !== undefined ? String(item.estimatedValue) : '',
    location: item?.location ?? '',
  });
  const [images, setImages] = useState<File[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const currentImages = item?.images ?? [];
  const maxNewImages = Math.max(0, FILE_UPLOAD.MAX_FILES - currentImages.length);

  const previews = useMemo(() => images.map((file) => URL.createObjectURL(file)), [images]);
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const handleImages = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    const valid = files.filter(
      (file) => FILE_UPLOAD.ACCEPTED_TYPES.includes(file.type) && file.size <= FILE_UPLOAD.MAX_FILE_SIZE
    );
    const problems: string[] = [];
    if (valid.length < files.length) problems.push('Solo se aceptan imágenes JPG, PNG o WebP de hasta 5 MB.');
    if (images.length + valid.length > maxNewImages) {
      problems.push(`Máximo ${FILE_UPLOAD.MAX_FILES} imágenes por item.`);
    }
    setErrors((prev) => ({ ...prev, images: problems.join(' ') }));
    setImages((prev) => [...prev, ...valid].slice(0, maxNewImages));
  };

  const validate = () => {
    const found: Record<string, string> = {};
    if (formData.title.trim().length < 3) found.title = 'El título debe tener al menos 3 caracteres';
    if (formData.description.trim().length < 10) {
      found.description = 'La descripción debe tener al menos 10 caracteres';
    }
    if (!formData.category_id) found.category_id = 'La categoría es requerida';
    if (!formData.condition) found.condition = 'El estado es requerido';
    if (!formData.location.trim()) found.location = 'La ubicación es requerida';
    if (formData.estimated_value && !(Number(formData.estimated_value) >= 0)) {
      found.estimated_value = 'El valor debe ser un número positivo';
    }
    setErrors(found);
    return Object.keys(found).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate() || !formData.condition) return;
    try {
      const { id, imageErrors } = await saveItem(
        {
          title: formData.title.trim(),
          description: formData.description.trim(),
          category_id: formData.category_id,
          condition: formData.condition,
          estimated_value: formData.estimated_value ? Number(formData.estimated_value) : null,
          city: formData.location.trim(),
        },
        images,
        item?.id
      );
      if (imageErrors.length) {
        alert(`El item se guardó, pero estas imágenes no se subieron:\n${imageErrors.join('\n')}`);
      }
      onSaved(id);
    } catch (err) {
      setErrors({ general: errorMessage(err, 'No se pudo guardar el item') });
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8" noValidate>
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-6">Información Básica</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="md:col-span-2">
            <Input
              label="Título del item *"
              name="title"
              value={formData.title}
              onChange={handleChange}
              error={errors.title}
              maxLength={200}
              placeholder="Ej: Bicicleta de montaña Trek"
            />
          </div>

          <div>
            <label htmlFor="category_id" className="block text-sm font-medium text-gray-700 mb-1">
              Categoría *
            </label>
            <select
              id="category_id"
              name="category_id"
              value={formData.category_id}
              onChange={handleChange}
              disabled={loadingCategories}
              className={fieldClass(errors.category_id)}
            >
              <option value="">{loadingCategories ? 'Cargando...' : 'Selecciona una categoría'}</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
            {(errors.category_id || categoriesError) && (
              <p className="mt-1 text-sm text-red-600">{errors.category_id || categoriesError}</p>
            )}
          </div>

          <div>
            <label htmlFor="condition" className="block text-sm font-medium text-gray-700 mb-1">
              Estado *
            </label>
            <select
              id="condition"
              name="condition"
              value={formData.condition}
              onChange={handleChange}
              className={fieldClass(errors.condition)}
            >
              <option value="">Selecciona el estado</option>
              {ITEM_CONDITIONS.map(({ value, label, description }) => (
                <option key={value} value={value}>{`${label} — ${description}`}</option>
              ))}
            </select>
            {errors.condition && <p className="mt-1 text-sm text-red-600">{errors.condition}</p>}
          </div>

          <div className="md:col-span-2">
            <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-1">
              Descripción *
            </label>
            <textarea
              id="description"
              name="description"
              value={formData.description}
              onChange={handleChange}
              rows={4}
              maxLength={2000}
              className={fieldClass(errors.description)}
              placeholder="Describe tu item, su estado, características especiales, etc."
            />
            {errors.description && <p className="mt-1 text-sm text-red-600">{errors.description}</p>}
          </div>

          <Input
            label="Valor estimado (opcional)"
            name="estimated_value"
            type="number"
            min="0"
            step="0.01"
            value={formData.estimated_value}
            onChange={handleChange}
            error={errors.estimated_value}
            placeholder="Ej: 150"
          />
          <Input
            label="Ubicación *"
            name="location"
            value={formData.location}
            onChange={handleChange}
            error={errors.location}
            maxLength={100}
            placeholder="Ej: Medellín, Colombia"
          />
        </div>
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-6">Imágenes</h2>
        {maxNewImages > 0 && (
          <label
            htmlFor="images"
            className="block border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:bg-gray-50"
          >
            <Upload className="mx-auto h-12 w-12 text-gray-400" />
            <span className="mt-2 block text-sm font-medium text-gray-900">
              {currentImages.length ? `Agrega hasta ${maxNewImages} imágenes más` : `Sube hasta ${maxNewImages} imágenes`}
            </span>
            <span className="mt-1 block text-sm text-gray-500">JPG, PNG o WebP, hasta 5 MB cada una</span>
            <input
              id="images"
              type="file"
              multiple
              accept={FILE_UPLOAD.ACCEPTED_TYPES.join(',')}
              onChange={handleImages}
              className="sr-only"
            />
          </label>
        )}
        {errors.images && <p className="mt-2 text-sm text-red-600">{errors.images}</p>}

        {(currentImages.length > 0 || previews.length > 0) && (
          <div className="mt-4 grid grid-cols-2 md:grid-cols-5 gap-4">
            {currentImages.map((src) => (
              <div key={src} className="relative h-24 rounded-lg overflow-hidden">
                <Image src={src} alt="Imagen actual" fill unoptimized className="object-cover" />
              </div>
            ))}
            {previews.map((src, index) => (
              <div key={src} className="relative h-24">
                <Image
                  src={src}
                  alt={`Imagen nueva ${index + 1}`}
                  fill
                  unoptimized
                  className="object-cover rounded-lg"
                />
                <button
                  type="button"
                  aria-label={`Quitar imagen ${index + 1}`}
                  onClick={() => setImages((prev) => prev.filter((_, i) => i !== index))}
                  className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {errors.general && (
        <p role="alert" className="rounded-lg bg-red-50 border border-red-200 p-4 text-sm text-red-700">
          {errors.general}
        </p>
      )}

      <div className="flex gap-4">
        <Link href={cancelHref} className="flex-1">
          <Button type="button" variant="outline" className="w-full">Cancelar</Button>
        </Link>
        <Button type="submit" disabled={saving} className="flex-1">
          {saving ? 'Guardando...' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
