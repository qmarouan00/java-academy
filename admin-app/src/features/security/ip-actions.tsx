"use client";

import { useState } from "react";
import { ShieldBan, Tag } from "lucide-react";
import { ConfirmAction } from "@/blocks/confirm-action";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/core/api";
import { act } from "@/core/notify";
import { useMessages } from "@/core/i18n";
import { invalidateQueries } from "@/core/query";
import { messages } from "./messages";


/** Label + block actions for one IP fingerprint. Used by every IP table of the security screen. */
export function IpActions({ ipHash, label }: { ipHash: string; label?: string }) {
  const m = useMessages(messages);
  return (
    <div className="security-actions">
      <IpLabelDialog ipHash={ipHash} current={label ?? ""} />
      <ConfirmAction
        trigger={<Button variant="ghost" size="icon-sm" aria-label={m.blockIp(ipHash)}><ShieldBan /></Button>}
        title={m.blockTitle}
        description={m.blockDesc(ipHash)}
        confirmLabel={m.block}
        onConfirm={async () => { if (await act(() => api.post("admin/block", { type: "ip", value: ipHash, reason: m.blockedReason }), m.blocked)) invalidateQueries("admin/"); }}
      />
    </div>
  );
}

function IpLabelDialog({ ipHash, current }: { ipHash: string; current: string }) {
  const m = useMessages(messages);
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(current);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await act(() => api.post("admin/ip-label", { ipHash, label: value.trim() }), value.trim() ? m.labelSaved : m.labelRemoved)) {
      setOpen(false);
      invalidateQueries("admin/");
    }
  };
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setValue(current); }}>
      <DialogTrigger render={<Button variant="ghost" size="icon-sm" aria-label={m.labelIp(ipHash)} />}><Tag /></DialogTrigger>
      <DialogContent>
        <form className="label-dialog__form" onSubmit={save}>
          <DialogHeader>
            <DialogTitle>{m.labelTitle}</DialogTitle>
            <DialogDescription>{m.labelDescA} <span className="security-ip__hash">{ipHash}</span> {m.labelDescB}</DialogDescription>
          </DialogHeader>
          <Label htmlFor="ip-label-input" className="visually-hidden">{m.labelField}</Label>
          <Input id="ip-label-input" autoFocus maxLength={40} placeholder={m.labelPlaceholder} value={value} onChange={(e) => setValue(e.target.value)} />
          <div className="label-dialog__presets">
            {m.presets.map((p) => <Button key={p} type="button" variant="outline" size="xs" onClick={() => setValue(p)}>{p}</Button>)}
          </div>
          <DialogFooter>
            {current ? <Button type="button" variant="ghost" onClick={() => setValue("")}>{m.remove}</Button> : null}
            <Button type="submit">{m.save}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
