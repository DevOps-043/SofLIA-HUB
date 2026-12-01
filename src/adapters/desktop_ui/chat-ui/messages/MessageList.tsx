import { ChatLoadingIndicator } from '../ChatLoadingIndicator';
import type { ChatUIController } from '../useChatUIController';
import { ChatMessageItem } from './ChatMessageItem';

export function MessageList({ controller }: { controller: ChatUIController }) {
  const messages = controller.props.messages;
  const chat = controller.runtime.chat;
  const latestAssistantIndex = messages.map(message => message.role).lastIndexOf('model');
  const last = messages[messages.length - 1];
  const pending = chat.showLoadingUI && last?.role === 'model' && (!last.text || last.text === '...') ? last : undefined;
  const { messagesEndRef } = controller.refs;

  return (
    <div className="min-w-0 flex-1">
      <div className="mx-auto min-w-0 max-w-5xl space-y-6 overflow-hidden px-4 py-6">
        {messages.map((message, index) => message === pending && !message.activity?.length ? null : (
          <ChatMessageItem key={message.id} controller={controller} message={message} pending={message === pending} activeAvatar={index === latestAssistantIndex} />
        ))}
        {chat.showLoadingUI && !pending?.activity?.length && <ChatLoadingIndicator activeToolCall={chat.activeToolCall} />}
        <div ref={messagesEndRef} />
      </div>
    </div>
  );
}
