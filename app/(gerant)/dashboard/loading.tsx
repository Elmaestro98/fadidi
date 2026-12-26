/** Silhouette de la page pendant la lecture des chiffres. */
export default function Chargement() {
  const bloc = "skeleton rounded-bloc bg-base-200";
  return (
    <div aria-busy className="flex flex-col gap-5">
      <div className="skeleton h-14 w-64 rounded-box bg-base-200" />
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`${bloc} h-48`} />
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-3">
        <div className={`${bloc} h-112 xl:col-span-2`} />
        <div className={`${bloc} h-112`} />
      </div>
    </div>
  );
}
