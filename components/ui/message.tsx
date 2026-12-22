import { CircleAlert, CircleCheck, Info } from "lucide-react";

const TONS = {
  info: { classes: "bg-base-200 text-base-content", Icone: Info, role: "status" },
  succes: { classes: "bg-success text-success-content", Icone: CircleCheck, role: "status" },
  erreur: { classes: "bg-error text-error-content", Icone: CircleAlert, role: "alert" },
} as const;

type MessageProps = {
  ton?: keyof typeof TONS;
  titre?: string;
  children: React.ReactNode;
};

/** Bandeau de message dans un écran (erreur d'enregistrement, confirmation, information). */
export function Message({ ton = "info", titre, children }: MessageProps) {
  const { classes, Icone, role } = TONS[ton];
  return (
    <div role={role} className={`flex items-start gap-3 rounded-box p-4 ${classes}`}>
      <Icone aria-hidden size={22} className="mt-0.5 shrink-0" />
      <div className="flex flex-col gap-0.5">
        {titre && <p className="font-semibold">{titre}</p>}
        <div className="text-corps">{children}</div>
      </div>
    </div>
  );
}
