"use client";

import { useTeacher } from "@/components/shell/guard";
import { MessagesScreen } from "@/components/messages/messages-screen";
import { EmptyState, PageHeading, useDocumentTitle } from "@/components/shared/states";
import { teacherConversations } from "@/lib/messages";

export default function TeacherMessagesPage() {
  useDocumentTitle("Messages");
  const { state, teacher } = useTeacher();
  const items = teacherConversations(state);
  return (
    <>
      <PageHeading description="One private conversation per enrollment. Share bank details, check payment proof against the account, then confirm payment here.">
        Messages
      </PageHeading>
      {items.length ? (
        <MessagesScreen state={state} items={items} viewer="teacher" authorName={teacher.name} storageKey="alr:teach:messages" />
      ) : (
        <EmptyState title="No conversations yet">Each submitted enrollment gets a conversation with its family.</EmptyState>
      )}
    </>
  );
}
