import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { sendPhoneMessage } from './backend';
import type { Lang } from './i18n';
import './phone.css';

const L: Record<Lang, Record<string, string>> = {
  zh: { title: '傳留言給主播', name: '你的暱稱（可不填）', msg: '想對主播說什麼？（40 字內）', send: '送出留言', ok: '送出了！看大螢幕', blocked: '這句話不能送出，換個說法吧', fail: '沒送出去，再試一次', quick: '主播好可愛|你最喜歡什麼科目？|我也想當 VTuber|加油！' },
  en: { title: 'Message the streamer', name: 'Nickname (optional)', msg: 'Your message (max 40)', send: 'Send', ok: 'Sent! Look at the big screen', blocked: "That can't be sent, try other words", fail: 'Not sent, try again', quick: 'So cute!|Favorite subject?|I want to be a VTuber too|You got this!' },
  ja: { title: '配信者にコメント', name: 'ニックネーム（任意）', msg: 'メッセージ（40字まで）', send: '送信', ok: '送信しました！大画面を見てね', blocked: 'その言葉は送れません', fail: '送れませんでした', quick: 'かわいい！|好きな教科は？|がんばって！' },
  ko: { title: '스트리머에게 채팅', name: '닉네임 (선택)', msg: '메시지 (40자 이내)', send: '보내기', ok: '보냈어요! 큰 화면을 보세요', blocked: '그 말은 보낼 수 없어요', fail: '보내지 못했어요', quick: '귀여워요!|좋아하는 과목은?|화이팅!' },
};

function Phone() {
  const q = new URLSearchParams(location.search).get('lang');
  const lang: Lang = q === 'en' || q === 'ja' || q === 'ko' ? q : 'zh';
  const t = L[lang];
  const [name, setName] = useState(() => localStorage.getItem('vt-nick') || '');
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);

  const send = async (body = text) => {
    if (!body.trim() || busy || Date.now() < wait) return;
    setBusy(true);
    localStorage.setItem('vt-nick', name);
    const r = await sendPhoneMessage(name, body);
    setBusy(false);
    setMsg(r === 'ok' ? t.ok : r === 'blocked' ? t.blocked : t.fail);
    if (r === 'ok') {
      setText('');
      setWait(Date.now() + 5000);
    }
  };

  return (
    <div className="ph">
      <img className="ph-logo" src="./stream/next_logo.png" alt="NEXT！下一站，未來" />
      <h1>💬 {t.title}</h1>
      <input value={name} maxLength={12} placeholder={t.name} onChange={(e) => setName(e.target.value)} />
      <textarea value={text} maxLength={40} placeholder={t.msg} onChange={(e) => setText(e.target.value)} />
      <div className="ph-quick">
        {t.quick.split('|').map((s) => (
          <button key={s} onClick={() => void send(s)}>
            {s}
          </button>
        ))}
      </div>
      <button className="ph-send" disabled={busy || !text.trim()} onClick={() => void send()}>
        {t.send}
      </button>
      {msg && <div className="ph-msg">{msg}</div>}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<Phone />);
