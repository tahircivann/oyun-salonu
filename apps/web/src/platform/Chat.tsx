import { useEffect, useRef, useState } from 'react';
import type { RoomState } from '@salon/platform';
import { MAX_CHAT } from '@salon/platform';

interface Props {
  room: RoomState;
  send: (text: string) => Promise<boolean>;
  /** Kilitliyken gösterilecek açıklama. */
  lockedReason?: string;
  /** Oyuncu adının yanında gösterilecek küçük etiket (örn. infaz edildi). */
  badge?: (playerId: string) => string | null;
}

/** Oda sohbeti. Divan gibi sosyal çıkarım oyunlarının merkezinde. */
export function Chat({ room, send, lockedReason, badge }: Props) {
  const [text, setText] = useState('');
  const list = useRef<HTMLDivElement>(null);
  const lastId = room.chat[room.chat.length - 1]?.id;

  useEffect(() => {
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lastId]);

  const submit = async () => {
    const t = text.trim();
    if (!t || !room.canChat) return;
    if (await send(t)) setText('');
  };

  return (
    <div className="chat">
      <div className="chat-list" ref={list}>
        {room.chat.length === 0 && <div className="chat-empty">Henüz mesaj yok. Tartışmayı başlat.</div>}
        {room.chat.map((m) =>
          m.system ? (
            <div key={m.id} className="chat-system">
              {m.text}
            </div>
          ) : (
            <div key={m.id} className={`chat-msg${m.playerId === room.youId ? ' mine' : ''}`}>
              <b>
                {m.name}
                {m.playerId && badge?.(m.playerId) ? <span className="chat-badge"> {badge(m.playerId)}</span> : null}
              </b>
              <span>{m.text}</span>
            </div>
          ),
        )}
      </div>
      <form
        className="chat-form"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <input
          value={text}
          maxLength={MAX_CHAT}
          disabled={!room.canChat}
          placeholder={room.canChat ? 'Mesaj yaz…' : (lockedReason ?? 'Şu an yazamazsın')}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit" disabled={!room.canChat || !text.trim()}>
          Gönder
        </button>
      </form>
    </div>
  );
}
