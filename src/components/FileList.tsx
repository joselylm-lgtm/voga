import { FileText, Film, Image as ImageIcon, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { deleteFile } from "@/app/actions/clients";
import type { ClientFile, Profile } from "@/lib/types";
import { fmtDateTime, fmtSize } from "@/lib/utils";
import { Empty } from "@/components/ui";

export async function FileList({ files, profiles, canDelete, empty = "Nenhum arquivo ainda." }: {
  files: ClientFile[]; profiles: Profile[]; canDelete: (f: ClientFile) => boolean; empty?: string;
}) {
  if (!files.length) return <Empty>{empty}</Empty>;
  const supabase = await createClient();
  const { data: signed } = await supabase.storage.from("client-files").createSignedUrls(files.map((f) => f.storage_path), 3600);
  const url = (p: string) => signed?.find((s) => s.path === p)?.signedUrl ?? undefined;
  const who = (id: string | null) => profiles.find((p) => p.id === id)?.full_name ?? "";
  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {files.map((f) => {
        const isImg = f.mime?.startsWith("image/");
        const Icon = f.mime?.startsWith("video/") ? Film : isImg ? ImageIcon : FileText;
        const href = url(f.storage_path);
        return (
          <li key={f.id} className="group flex min-w-0 items-center gap-3 rounded-xl border border-line bg-white p-3">
            <a href={href} target="_blank" rel="noreferrer" className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg bg-nude text-wine-800">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {isImg && href ? <img src={href} alt="" className="size-full object-cover" /> : <Icon className="size-5" strokeWidth={1.6} />}
            </a>
            <div className="min-w-0 flex-1">
              <a href={href} target="_blank" rel="noreferrer" className="block truncate text-sm font-medium hover:text-wine-800">{f.name}</a>
              <div className="truncate text-xs text-ash">{f.folder} · {fmtSize(f.size)}</div>
              <div className="truncate text-xs text-ash">{who(f.uploaded_by)} · {fmtDateTime(f.created_at)}</div>
            </div>
            {canDelete(f) && (
              <form action={deleteFile}>
                <input type="hidden" name="id" value={f.id} />
                <button className="grid size-8 place-items-center rounded-lg text-ash opacity-60 hover:bg-wine-50 hover:text-wine-700 group-hover:opacity-100" aria-label={`Excluir ${f.name}`}><Trash2 className="size-4" /></button>
              </form>
            )}
          </li>
        );
      })}
    </ul>
  );
}
