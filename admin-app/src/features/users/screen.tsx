"use client";

import { Ban, Users } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useMessages } from "@/core/i18n";
import { useUrlState } from "@/core/url-state";
import { messages } from "./messages";
import { Accounts } from "./accounts";
import { BlockedTab } from "./blocked-tab";
import "./users.css";

export default function UsersScreen() {
  const m = useMessages(messages);
  const [tab, setTab] = useUrlState("tab", "accounts");
  return (
    <Tabs value={tab} onValueChange={(v) => setTab(String(v))} className="users-screen">
      <TabsList>
        <TabsTrigger value="accounts"><Users aria-hidden /> {m.accounts}</TabsTrigger>
        <TabsTrigger value="blocked"><Ban aria-hidden /> {m.blocks}</TabsTrigger>
      </TabsList>
      <TabsContent value="accounts"><Accounts /></TabsContent>
      <TabsContent value="blocked"><BlockedTab /></TabsContent>
    </Tabs>
  );
}
