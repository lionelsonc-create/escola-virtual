'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrCodeProps {
  value: string;
  size?: number;
  alt?: string;
  className?: string;
}

/**
 * Renderiza um QR Code real (imagem PNG em data URL) gerado no navegador.
 * Usado nos links de matrícula de alunos.
 */
export function QrCode({ value, size = 160, alt = 'QR Code', className }: QrCodeProps) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;

    if (!value) {
      setSrc(null);
      return;
    }

    QRCode.toDataURL(value, { width: size, margin: 1 })
      .then((url) => {
        if (ativo) setSrc(url);
      })
      .catch(() => {
        if (ativo) setSrc(null);
      });

    return () => {
      ativo = false;
    };
  }, [value, size]);

  if (!src) return null;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} width={size} height={size} className={className} />
  );
}
