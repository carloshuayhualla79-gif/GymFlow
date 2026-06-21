interface AvatarProps {
  photoUrl?: string | null;
  initials: string;
  sizeClass: string; // ej. "w-10 h-10"
  fallbackClass: string; // colores/tamaño de texto del respaldo
}

// Foto del cliente si tiene, o sus iniciales como respaldo.
export default function Avatar({ photoUrl, initials, sizeClass, fallbackClass }: AvatarProps) {
  return (
    <div
      className={`${sizeClass} rounded-full overflow-hidden shrink-0 flex items-center justify-center font-semibold ${
        photoUrl ? "bg-slate-100" : fallbackClass
      }`}
    >
      {photoUrl ? (
        <img src={photoUrl} alt={initials} className="w-full h-full object-cover" />
      ) : (
        initials
      )}
    </div>
  );
}
