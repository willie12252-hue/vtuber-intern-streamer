// Phone page behind the score-card QR: plays and downloads one clip for 24 hours.
import { getClip } from './backend';

type L = 'zh' | 'en' | 'ja' | 'ko';
const TXT: Record<L, Record<string, string>> = {
  zh: { title: '你的 VTuber 直播影片', dl: '⬇ 下載影片', note: '影片會在 {t} 自動刪除，請盡快下載。iPhone 可以按下載後存到「檔案」，或在影片上長按儲存。', gone: '這支影片已經超過 24 小時，自動刪除了。', fail: '影片暫時打不開，請稍後再試一次。', bad: '找不到這支影片。' },
  en: { title: 'Your VTuber live clip', dl: '⬇ Download', note: 'This clip will be deleted automatically at {t}. Please download it soon.', gone: 'This clip is more than 24 hours old and has been deleted.', fail: 'The clip can’t be opened right now. Please try again later.', bad: 'Clip not found.' },
  ja: { title: 'あなたの VTuber 配信動画', dl: '⬇ ダウンロード', note: 'この動画は {t} に自動で削除されます。お早めに保存してください。', gone: 'この動画は24時間を過ぎたため削除されました。', fail: '動画を開けませんでした。しばらくしてからもう一度お試しください。', bad: '動画が見つかりません。' },
  ko: { title: '나의 VTuber 방송 영상', dl: '⬇ 다운로드', note: '이 영상은 {t}에 자동으로 삭제돼요. 빨리 저장해 주세요.', gone: '24시간이 지나 영상이 삭제되었어요.', fail: '지금은 영상을 열 수 없어요. 잠시 후 다시 시도해 주세요.', bad: '영상을 찾을 수 없어요.' },
};

const q = new URLSearchParams(location.search);
const lang = (['zh', 'en', 'ja', 'ko'].includes(q.get('lang') || '') ? q.get('lang') : 'zh') as L;
const T = TXT[lang];
document.documentElement.lang = lang === 'zh' ? 'zh-Hant' : lang;
document.title = `${T.title}｜NEXT 2027`;
const card = document.getElementById('card')!;
const msg = (t: string) => {
  card.replaceChildren();
  const d = document.createElement('div');
  d.className = 'msg';
  d.textContent = t;
  card.append(d);
};

const id = q.get('id') || '';
if (!/^[A-Za-z0-9]{14}$/.test(id)) msg(T.bad);
else
  void getClip(id).then((r) => {
    if (r === 'gone') return msg(T.gone);
    if (r === 'fail' || !r.video) return msg(T.fail);
    card.replaceChildren();
    const h = document.createElement('h1');
    h.textContent = T.title;
    const v = document.createElement('video');
    v.src = r.video;
    v.controls = true;
    v.playsInline = true;
    v.preload = 'metadata';
    const a = document.createElement('a');
    a.className = 'btn';
    a.href = r.download;
    a.textContent = T.dl;
    const p = document.createElement('p');
    const when = new Date(r.expiresAt);
    p.textContent = T.note.replace('{t}', when.toLocaleString(lang === 'zh' ? 'zh-TW' : lang, { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }));
    card.append(h, v, a, p);
  });
