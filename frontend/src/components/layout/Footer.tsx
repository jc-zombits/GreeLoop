import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Mail, Phone, MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';

export const Footer: React.FC = () => {
  return (
    <footer className={cn(
      "bg-surface border-t border-card-border transition-colors duration-200"
    )}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Logo y descripción */}
          <div className="col-span-1 md:col-span-2">
            <div className="flex items-center space-x-2 mb-4">
              <Image src="/greenloop-logo.svg" alt="GreenLoop" width={32} height={32} />
              <span className="text-xl font-bold text-text-primary">GreenLoop</span>
            </div>
            <p className="text-text-secondary mb-4">
              Plataforma de intercambio sostenible que promueve la economía circular 
              y reduce el desperdicio a través del intercambio de objetos.
            </p>
            <div className="flex space-x-4">
              <a href="#" className="text-text-secondary hover:text-primary transition-colors">
                <Mail className="h-5 w-5" />
              </a>
              <a href="#" className="text-text-secondary hover:text-primary transition-colors">
                <Phone className="h-5 w-5" />
              </a>
              <a href="#" className="text-text-secondary hover:text-primary transition-colors">
                <MapPin className="h-5 w-5" />
              </a>
            </div>
          </div>

          {/* Enlaces rápidos */}
          <div>
            <h3 className="text-lg font-semibold mb-4 text-text-primary">Enlaces Rápidos</h3>
            <ul className="space-y-2">
              <li>
                <Link href="/dashboard" className="text-text-secondary hover:text-primary transition-colors">
                  Dashboard
                </Link>
              </li>
              <li>
                <Link href="/categories" className="text-text-secondary hover:text-primary transition-colors">
                  Categorías
                </Link>
              </li>
              <li>
                <Link href="/items" className="text-text-secondary hover:text-primary transition-colors">
                  Mis Items
                </Link>
              </li>
              <li>
                <Link href="/exchanges" className="text-text-secondary hover:text-primary transition-colors">
                  Intercambios
                </Link>
              </li>
            </ul>
          </div>

          {/* Soporte */}
          <div>
            <h3 className="text-lg font-semibold mb-4 text-text-primary">Soporte</h3>
            <ul className="space-y-2">
              <li>
                <Link href="/help" className="text-text-secondary hover:text-primary transition-colors">
                  Centro de Ayuda
                </Link>
              </li>
              <li>
                <Link href="/contact" className="text-text-secondary hover:text-primary transition-colors">
                  Contacto
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="text-text-secondary hover:text-primary transition-colors">
                  Privacidad
                </Link>
              </li>
              <li>
                <Link href="/terms" className="text-text-secondary hover:text-primary transition-colors">
                  Términos
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-card-border mt-8 pt-8 text-center">
          <p className="text-text-muted">
            © 2025 GreenLoop. Todos los derechos reservados.
          </p>
        </div>
      </div>
    </footer>
  );
};
