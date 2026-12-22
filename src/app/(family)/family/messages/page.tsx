"use client";

import { useTranslation } from "react-i18next";
import { useFamily } from "@/components/shell/guard";
import { MessagesScreen } from "@/components/messages/messages-screen";
import { EmptyState, LinkButton, PageHeading, useDocumentTitle } from "@/components/shared/states";
import { familyConversations } from "@/lib/messages";

export default function FamilyMessagesPage() {
  const { t: translate } = useTranslation();
  useDocumentTitle("Messages");
  const { state, family } = useFamily();
  const items = familyConversations(state, family.id);
  return (
    <>
      <PageHeading>
        {translate("Messages")}
      </PageHeading>
      {items.length ? (
        <MessagesScreen state={state} items={items} viewer="family" authorName={family.adultName || "Parent or guardian"} storageKey="alr:family:messages" />
      ) : (
        <EmptyState title={translate("No conversations yet")} action={<LinkButton href="/family/enroll">{translate("Enroll your child")}</LinkButton>}>
          {translate("A conversation opens when you submit an enrollment.")}
        </EmptyState>
      )}
    </>
  );
}
