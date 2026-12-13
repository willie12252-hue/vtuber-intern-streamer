import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import {
  CHAT_POOL,
  DICTS,
  GIFT_LINES,
  LANG_LABEL,
  MIC_CHAT,
  NAMES,
  REPLIES,
  TROLL_LINE,
  type Lang,
  type Want,
} from "./i18n";
import { Puppet } from "./puppet";
import { bgm, sfx, sfxStream, unlockAudio } from "./sfx";
import { sendWish } from "./backend";
import { drawClipBase, drawClipFrame, STAGE_H, type ClipState } from "./clip";
import { cleanText } from "./config";
import { SplitFlap } from "./SplitFlap";
import { trackEvent, trackView } from "./track";

const W = 1080;
const H = 1920;
const LIVE_SECONDS = 90;
const PENDING_MS = 7000;
const REH_MS = 4500;
const END_IDLE_MS = 45000;
const DEBUT_IDLE_MS = 90000;
const SELFTEST =
  typeof location !== "undefined" &&
  new URLSearchParams(location.search).has("selftest");
const AVATARS = ["🐻", "🌱", "🤖", "🌸", "🦊", "🐱", "🐧", "🦄", "🐼", "🐳"];
const AVA_COLORS = [
  "#4f8dff",
  "#ff7eb6",
  "#f5b82e",
  "#55c76a",
  "#9b7cf0",
  "#3fc7d9",
];
function avaColor(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) | 0;
  const c = AVA_COLORS[Math.abs(h) % AVA_COLORS.length];
  return `radial-gradient(circle at 50% 35%, ${c}aa, ${c})`;
}
const WANT_ICON: Record<Want, string> = {
  smile: "😊",
  wave: "👋",
  reply: "💬",
};

const EXTRA: Record<Lang, Record<string, string>> = {
  zh: {
    giftTag: "贊助留言",
    camTag: "本人",
    consentBtn: "影片加上我的真人小視窗",
    consentOn: "已同意：影片角落會有你本人",
    consentTitle: "真人小視窗 說明",
    consentBody:
      "鏡頭會偵測你的表情，讓主播跟著你動。表情偵測只在這台裝置上進行，不會上傳。\n按「我同意」後，這次 90 秒直播的影片角落，會出現你本人的小畫面。\n影片只存在你這台手機裡，不會上傳到雲端，結束後按成績單上的按鈕就能存下來。\n影片只供你個人留念，主辦與執行單位不會拿去做其他用途。要不要分享給別人，由你自己決定。\n未滿 18 歲，請由家長或監護人看過後按下同意。",
    howTitle: "怎麼玩？",
    howSteps:
      "✏️|出道|幫自己取一個主播名字\n🎯|彩排|觀眾要什麼，就按下面對的按鈕，先練 3 題\n🔴|直播 90 秒|聊天室發亮的留言在等你，按 😊 笑一個、👋 打招呼、💬 回覆留言。回得越快，觀眾越多，還會收到贊助\n⚡|突發狀況|忘記開麥、酸民來了，照畫面中間的按鈕馬上處理\n🏆|下播|看成績單拿稱號，還能把直播影片存到手機\n📷|小撇步|開鏡頭的話，主播會跟著你的表情一起動",
    howGo: "知道了，開始！",
    agree: "我同意",
    noThanks: "不用了",
    clipTitle: "存下你的直播影片",
    clipUp: "影片整理中…",
    clipFail: "這次影片沒有錄成功",
    clipNote: "按這裡看影片、存到手機",
    hello: "大家好～我是{name}！",
    rehSmile: "笑一個給我們看～",
    rehWave: "跟大家打個招呼！",
    rehReply: "主播你最喜歡什麼科目？",
    rehReplyAns: "我最喜歡自然課！",
    micFixed: "啊！現在聽得到了嗎？",
    muted: "🔇（大家聽不到…）",
    kindReply: "謝謝你的建議，我會更努力！",
    blocked: "已封鎖，聊天室恢復和平",
    phoneThanks: "謝謝手機前的你！",
    welcome: "{name} 開台囉！",
    rec: "錄影中",
    you: "主播",
    idleHint: "按「開始實習」就能當主播",
    camFail: "開不了鏡頭，先用按鈕玩",
    wishLocal: "收到了，會轉給工作人員",
    blockedText: "這句話不能送出喔，換個說法吧",
    tapHint: "亮起來的留言，按對應的按鈕回應",
    source: "開源專案 LangCore Live2D Studio（AGPL-3.0）",
    scanInvite: "掃 QR 一起來玩",
    now: "現在",
  },
  en: {
    giftTag: "Super chat",
    camTag: "Me",
    consentBtn: "Add my camera window to the clip",
    consentOn: "Agreed: you will appear in the corner",
    consentTitle: "About the camera window",
    consentBody:
      'The camera tracks your expressions so the streamer moves with you. This runs on this device only and is never uploaded.\nIf you tap "I agree", a small window of you will appear in the corner of this 90-second clip.\nThe clip stays on this phone only and is never uploaded. Save it with the button on your score card.\nThe clip is for your personal keepsake only. The organizers will not use it for anything else. Whether to share it is up to you.\nUnder 18? Please ask a parent or guardian to read this and tap agree.',
    howTitle: "How to play",
    howSteps:
      "✏️|Debut|Pick your streamer name\n🎯|Rehearsal|Press the button the viewers ask for. 3 practice rounds\n🔴|90-second live|Glowing messages are waiting. Press 😊 Smile, 👋 Wave or 💬 Reply. The faster you answer, the more viewers and gifts you get\n⚡|Surprises|Mic off? Trolls? Press the button in the middle of the screen\n🏆|Wrap-up|Get your score card and title, and save your stream clip\n📷|Tip|Turn on the camera and the streamer copies your face",
    howGo: "Got it, let's go!",
    agree: "I agree",
    noThanks: "No thanks",
    clipTitle: "Save your stream clip",
    clipUp: "Preparing your clip…",
    clipFail: "The clip could not be recorded",
    clipNote: "Tap to watch and save it",
    hello: "Hi everyone, I'm {name}!",
    rehSmile: "Give us a smile!",
    rehWave: "Say hi to everyone!",
    rehReply: "What's your favorite subject?",
    rehReplyAns: "Science, for sure!",
    micFixed: "Oops! Can you hear me now?",
    muted: "🔇 (nobody can hear…)",
    kindReply: "Thanks for the feedback, I'll do better!",
    blocked: "Blocked. The chat is calm again.",
    phoneThanks: "Thanks for your message!",
    welcome: "{name} is live!",
    rec: "REC",
    you: "Streamer",
    idleHint: "Tap Start to become a streamer",
    camFail: "Camera unavailable, play with buttons",
    wishLocal: "Got it, we will pass it on",
    blockedText: "That can't be sent, try other words",
    tapHint: "Answer glowing messages with the matching button",
    source: "Open source: LangCore Live2D Studio (AGPL-3.0)",
    scanInvite: "Scan to play",
    now: "now",
  },
  ja: {
    giftTag: "スパチャ",
    camTag: "本人",
    consentBtn: "動画に本人ワイプを入れる",
    consentOn: "同意済み：動画のすみに本人が入ります",
    consentTitle: "本人ワイプについて",
    consentBody:
      "カメラで表情を読み取り、配信者があなたに合わせて動きます。処理はこの端末の中だけで行い、アップロードしません。\n「同意する」を押すと、今回の90秒配信の動画のすみに、あなた本人の小さな映像が入ります。\n動画はこのスマホの中だけに残り、アップロードしません。成績カードのボタンから保存できます。\n動画は個人の思い出用です。主催・運営がほかの目的に使うことはありません。共有するかどうかはご自身で決めてください。\n18歳未満の方は、保護者の方が読んでから同意を押してください。",
    howTitle: "あそびかた",
    howSteps:
      "✏️|デビュー|配信者の名前をつけよう\n🎯|リハーサル|視聴者のリクエストに合うボタンを押そう。3問練習\n🔴|90秒配信|光っているコメントが待っています。😊 笑顔、👋 あいさつ、💬 返信を押そう。早いほど視聴者と応援が増えます\n⚡|ハプニング|マイクオフや荒らしには、画面中央のボタンですぐ対応\n🏆|配信終了|成績カードで称号をもらい、配信動画も保存できます\n📷|コツ|カメラをオンにすると、配信者があなたの表情をまねします",
    howGo: "わかった、スタート！",
    agree: "同意する",
    noThanks: "やめておく",
    clipTitle: "配信動画を保存しよう",
    clipUp: "動画を準備中…",
    clipFail: "動画を録画できませんでした",
    clipNote: "タップして見る・保存する",
    hello: "みんな、こんにちは！{name}です！",
    rehSmile: "笑顔見せて〜",
    rehWave: "みんなにあいさつして！",
    rehReply: "好きな教科は？",
    rehReplyAns: "理科が大好き！",
    micFixed: "あっ！今聞こえる？",
    muted: "🔇（聞こえてない…）",
    kindReply: "アドバイスありがとう、がんばるね！",
    blocked: "ブロックしました",
    phoneThanks: "メッセージありがとう！",
    welcome: "{name} 配信スタート！",
    rec: "録画中",
    you: "配信者",
    idleHint: "「スタート」で配信者になろう",
    camFail: "カメラが使えません。ボタンで遊べます",
    wishLocal: "受け取りました",
    blockedText: "その言葉は送れません",
    tapHint: "光ったコメントに合うボタンを押そう",
    source: "オープンソース LangCore Live2D Studio（AGPL-3.0）",
    scanInvite: "スキャンして遊ぼう",
    now: "今",
  },
  ko: {
    giftTag: "후원 메시지",
    camTag: "본인",
    consentBtn: "영상에 내 얼굴 작은 창 넣기",
    consentOn: "동의함: 영상 구석에 본인이 나와요",
    consentTitle: "본인 작은 창 안내",
    consentBody:
      "카메라로 표정을 인식해 스트리머가 따라 움직여요. 인식은 이 기기 안에서만 하고 업로드하지 않아요.\n「동의」를 누르면 이번 90초 방송 영상 구석에 본인의 작은 화면이 들어가요.\n영상은 이 휴대폰에만 남고 업로드하지 않아요. 성적표의 버튼으로 저장할 수 있어요.\n영상은 개인 소장용이며, 주최·운영 측이 다른 용도로 쓰지 않아요. 공유할지는 직접 정하세요.\n만 18세 미만은 보호자가 읽은 뒤 동의를 눌러 주세요.",
    howTitle: "게임 방법",
    howSteps:
      "✏️|데뷔|스트리머 이름을 정해요\n🎯|리허설|시청자가 원하는 버튼을 눌러요. 3번 연습\n🔴|90초 방송|빛나는 댓글이 기다려요. 😊 웃기, 👋 인사, 💬 답글을 눌러요. 빨리 답할수록 시청자와 후원이 늘어요\n⚡|돌발 상황|마이크 꺼짐, 악플러에는 화면 가운데 버튼으로 바로 대응해요\n🏆|방송 끝|성적표로 칭호를 받고 방송 영상도 저장해요\n📷|팁|카메라를 켜면 스트리머가 내 표정을 따라 해요",
    howGo: "알겠어요, 시작!",
    agree: "동의",
    noThanks: "괜찮아요",
    clipTitle: "방송 영상 저장하기",
    clipUp: "영상 준비 중…",
    clipFail: "영상을 녹화하지 못했어요",
    clipNote: "눌러서 보고 저장하기",
    hello: "안녕하세요, {name}입니다!",
    rehSmile: "웃어 주세요~",
    rehWave: "모두에게 인사해요!",
    rehReply: "좋아하는 과목은?",
    rehReplyAns: "과학이 제일 좋아요!",
    micFixed: "앗! 이제 들려요?",
    muted: "🔇 (안 들려요…)",
    kindReply: "조언 고마워요, 더 노력할게요!",
    blocked: "차단했어요",
    phoneThanks: "메시지 고마워요!",
    welcome: "{name} 방송 시작!",
    rec: "녹화 중",
    you: "스트리머",
    idleHint: "시작을 눌러 스트리머가 되어 보세요",
    camFail: "카메라를 쓸 수 없어요. 버튼으로 해요",
    wishLocal: "받았어요",
    blockedText: "그 말은 보낼 수 없어요",
    tapHint: "빛나는 채팅에 맞는 버튼을 눌러요",
    source: "오픈소스 LangCore Live2D Studio (AGPL-3.0)",
    scanInvite: "스캔해서 함께해요",
    now: "지금",
  },
};

type Phase = "cover" | "debut" | "reh" | "count" | "live" | "end";

interface Chat {
  id: number;
  user: string;
  text: string;
  avatar: string;
  want?: Want;
  state?: "pending" | "done" | "miss";
  until?: number;
  gift?: boolean;
  phone?: boolean;
  troll?: boolean;
  system?: boolean;
  ans?: string;
}

interface Pop {
  id: number;
  text: string;
  x: number;
  y: number;
  at: number;
  tone: "good" | "bad" | "gold";
}

interface Game {
  phase: Phase;
  lang: Lang;
  name: string;
  chat: Chat[];
  pops: Pop[];
  viewers: number;
  peak: number;
  acts: number;
  hits: number;
  gifts: number;
  liveAt: number;
  left: number;
  nextChatAt: number;
  giftTimes: number[];
  incident: null | "mic" | "troll";
  incidentAt: number;
  micDone: boolean;
  trollDone: boolean;
  trollText: string;
  rehWants: Want[];
  rehIdx: number;
  rehUntil: number;
  rehResult: null | "good" | "miss";
  rehResultAt: number;
  countN: number;
  countAt: number;
  bubble: null | { text: string; until: number };
  endAt: number;
  lastPhoneId: number;
  consent: boolean;
  idleChatAt: number;
}

let uid = 1;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
// shuffle bag: every line shows once before any line repeats
type Bag = number[] & { last?: number };
const bags = new WeakMap<readonly unknown[], Bag>();
const draw = <T,>(arr: readonly T[]): T => {
  let bag = bags.get(arr);
  if (!bag || !bag.length) {
    const last = bag?.last;
    bag = arr.map((_, i) => i) as Bag;
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    if (bag.length > 1 && bag[bag.length - 1] === last)
      [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
    bags.set(arr, bag);
  }
  const i = bag.pop()!;
  bag.last = i;
  return arr[i];
};
const pick = <T,>(arr: readonly T[]) =>
  arr[Math.floor(Math.random() * arr.length)];
const fill = (s: string, name: string) => s.replace("{name}", name);

function shuffle<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

function initialLang(): Lang {
  const q = new URLSearchParams(location.search).get("lang");
  if (q === "en" || q === "ja" || q === "ko" || q === "zh") return q;
  return "zh";
}

function newGame(lang: Lang): Game {
  return {
    phase: "cover",
    lang,
    name: NAMES[lang][0],
    chat: [],
    pops: [],
    viewers: 0,
    peak: 0,
    acts: 0,
    hits: 0,
    gifts: 0,
    liveAt: 0,
    left: LIVE_SECONDS,
    nextChatAt: 0,
    giftTimes: [],
    incident: null,
    incidentAt: 0,
    micDone: false,
    trollDone: false,
    trollText: "",
    rehWants: [],
    rehIdx: 0,
    rehUntil: 0,
    rehResult: null,
    rehResultAt: 0,
    countN: 3,
    countAt: 0,
    bubble: null,
    endAt: 0,
    lastPhoneId: 0,
    consent: false,
    idleChatAt: 0,
  };
}

function isMobile(): boolean {
  return (
    matchMedia("(pointer: coarse)").matches &&
    Math.min(innerWidth, innerHeight) < 820
  );
}
function isStandalone(): boolean {
  return (
    matchMedia("(display-mode: standalone)").matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  );
}
function isIOS(): boolean {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

export default function StreamApp() {
  const G = useRef<Game>(newGame(initialLang()));
  const [, setTick] = useState(0);
  const [scale, setScale] = useState(1);
  const [loadErr, setLoadErr] = useState("");
  const [camState, setCamState] = useState<"off" | "starting" | "on" | "fail">(
    "off",
  );
  const [modal, setModal] = useState<
    null | "share" | "wish" | "video" | "consent" | "how"
  >(null);
  const [clip, setClip] = useState<{
    st: "off" | "rec" | "up" | "ok" | "fail";
  }>({ st: "off" });
  const clipRef = useRef<null | { stop: () => Promise<Blob | null> }>(null);
  const [wishText, setWishText] = useState("");
  const [nameDraft, setNameDraft] = useState("");
  const [nameErr, setNameErr] = useState(false);
  const nameTouchAt = useRef(0);
  const [wishMsg, setWishMsg] = useState("");
  const [copied, setCopied] = useState(false);
  const [shareQr, setShareQr] = useState("");
  const [rec, setRec] = useState<{ on: boolean; startedAt: number }>({
    on: false,
    startedAt: 0,
  });
  const [videoUrl, setVideoUrl] = useState("");
  const [homeTip, setHomeTip] = useState<null | "ios" | "android">(null);
  const installEvt = useRef<null | { prompt: () => Promise<void> }>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const puppet = useRef<Puppet | null>(null);
  const bgImg = useRef<HTMLImageElement | null>(null);
  const logoImg = useRef<HTMLImageElement | null>(null);
  const recRef = useRef<null | { stop: () => Promise<Blob | null> }>(null);

  const g = G.current;
  const T = DICTS[g.lang];
  const X = EXTRA[g.lang];
  const render = useCallback(() => setTick((n) => (n + 1) % 1e9), []);

  useEffect(() => trackView(G.current.lang), []);
  useEffect(() => bgm.preload(), []);

  // ---------- layout scale ----------
  useEffect(() => {
    const fit = () => setScale(Math.min(innerWidth / W, innerHeight / H));
    fit();
    addEventListener("resize", fit);
    return () => removeEventListener("resize", fit);
  }, []);

  // ---------- character ----------
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const p = new Puppet(c);
    p.view.zoom = 1.75;
    p.view.panX = 0;
    p.view.panY = -0.73;
    const q = new URLSearchParams(location.search);
    if (q.get("zoom")) p.view.zoom = Number(q.get("zoom"));
    if (q.get("panx")) p.view.panX = Number(q.get("panx"));
    if (q.get("pany")) p.view.panY = Number(q.get("pany"));
    puppet.current = p;
    p.load().catch((e: unknown) => setLoadErr(String(e)));
    let raf = 0;
    const loop = (now: number) => {
      p.frame(now);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      p.dispose();
      puppet.current = null;
    };
  }, []);

  // ---------- images for recording ----------
  useEffect(() => {
    const a = new Image();
    a.src = "./stream/bg.jpg";
    bgImg.current = a;
    const b = new Image();
    b.src = "./stream/next_logo.png";
    logoImg.current = b;
  }, []);

  // ---------- QR codes ----------
  useEffect(() => {
    const share = new URL(
      location.pathname.endsWith("/") ? "stream.html" : location.pathname,
      location.origin,
    );
    share.search = `?lang=${g.lang}`;
    const opts = {
      margin: 1,
      width: 420,
      color: { dark: "#0b2a8a", light: "#ffffff" },
    };
    void QRCode.toDataURL(share.toString(), opts).then(setShareQr);
  }, [g.lang]);

  // ---------- add-to-home ----------
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      installEvt.current = e as unknown as { prompt: () => Promise<void> };
    };
    addEventListener("beforeinstallprompt", onPrompt);
    return () => removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  const maybeHomeTip = () => {
    if (!isMobile() || isStandalone()) return;
    if (localStorage.getItem("vt-home-tip")) return;
    localStorage.setItem("vt-home-tip", "1");
    setHomeTip(isIOS() ? "ios" : "android");
  };

  // ---------- helpers ----------
  const pushChat = (c: Omit<Chat, "id">) => {
    g.chat.push({ id: uid++, ...c });
    if (g.chat.length > 30) g.chat.splice(0, g.chat.length - 30);
    sfx.blip();
  };
  const pop = (text: string, tone: Pop["tone"], x = 880, y = 520) => {
    g.pops.push({
      id: uid++,
      text,
      x: x + rnd(-40, 40),
      y,
      at: performance.now(),
      tone,
    });
  };
  const say = (text: string, ms?: number) => {
    const until =
      performance.now() + (ms ?? Math.min(3600, 900 + text.length * 120));
    g.bubble = { text, until };
    puppet.current?.talk(text.replace(/[^\p{L}\p{N}]/gu, "").length);
  };
  const addViewers = (n: number, showPop = true) => {
    g.viewers = Math.max(0, Math.round(g.viewers + n));
    g.peak = Math.max(g.peak, g.viewers);
    if (showPop && n !== 0)
      pop(`${n > 0 ? "+" : ""}${n}`, n > 0 ? "good" : "bad");
  };
  const pendingCount = () => g.chat.filter((c) => c.state === "pending").length;

  const randomChat = (allowWant: boolean): Omit<Chat, "id"> => {
    const pool = CHAT_POOL[g.lang];
    const c: Omit<Chat, "id"> = {
      user: draw(pool.users),
      text: "",
      avatar: pick(AVATARS),
    };
    if (allowWant) {
      const [text, want, ans] = draw(pool.lines);
      c.text = text;
      c.want = want;
      c.ans = ans;
      c.state = "pending";
      c.until = performance.now() + PENDING_MS;
    } else c.text = draw(pool.chatter);
    return c;
  };

  // ---------- phases ----------
  const toCover = () => {
    const old = G.current;
    dropClip();
    G.current = {
      ...newGame(old.lang),
      lastPhoneId: old.lastPhoneId,
      chat: [],
    };
    render();
  };

  const start = () => {
    unlockAudio();
    sfx.tap();
    g.phase = "debut";
    g.name = NAMES[g.lang][0];
    setNameDraft("");
    setNameErr(false);
    nameTouchAt.current = performance.now();
    trackEvent("start", { lang: g.lang, cam: camState === "on" });
    maybeHomeTip();
    render();
  };

  const submitName = () => {
    const typed = nameDraft.trim() || NAMES[g.lang][0];
    const ok = cleanText(typed, 10);
    if (!ok) {
      sfx.miss();
      setNameErr(true);
      return;
    }
    (document.activeElement as HTMLElement | null)?.blur();
    chooseName(ok);
  };

  const chooseName = (name: string) => {
    sfx.good();
    g.name = name;
    puppet.current?.wave();
    say(fill(X.hello, name));
    g.phase = "reh";
    g.rehWants = shuffle<Want>(["smile", "wave", "reply"]);
    g.rehIdx = 0;
    g.rehUntil = performance.now() + REH_MS + 1500;
    g.rehResult = null;
    render();
  };

  const toCount = () => {
    g.phase = "count";
    g.countN = 3;
    g.countAt = performance.now();
    sfx.tick();
  };

  const toLive = () => {
    const now = performance.now();
    g.phase = "live";
    g.liveAt = now;
    g.left = LIVE_SECONDS;
    g.viewers = Math.round(rnd(18, 40));
    g.peak = g.viewers;
    g.acts = 0;
    g.hits = 0;
    g.gifts = 0;
    g.nextChatAt = now + 1200;
    g.giftTimes = [20, 47, 76];
    g.micDone = false;
    g.trollDone = false;
    g.incident = null;
    g.chat = g.chat.filter((c) => c.phone).slice(-2);
    pushChat({
      user: "NEXT",
      text: fill(X.welcome, g.name),
      avatar: "📣",
      system: true,
    });
    sfx.go();
    puppet.current?.wave();
    say(fill(X.hello, g.name));
    startClip();
  };

  const toEnd = () => {
    g.phase = "end";
    g.endAt = performance.now();
    g.incident = null;
    g.bubble = null;
    sfx.end();
    puppet.current?.smile(3000);
    trackEvent("finish", {
      lang: g.lang,
      peak: g.peak,
      acts: g.acts,
      gifts: g.gifts,
    });
    finishClip();
  };

  const rank = () => (g.peak >= 1200 ? T.r3 : g.peak >= 600 ? T.r2 : T.r1);

  // ---------- player actions ----------
  const act = (w: Want) => {
    unlockAudio();
    const p = puppet.current;
    const now = performance.now();
    if (g.incident === "mic" || g.incident === "troll") return;

    const doMotion = (replyText?: string) => {
      if (w === "smile") {
        p?.smile();
      } else if (w === "wave") {
        p?.wave();
        if (g.phase !== "live") say(fill(X.hello, g.name));
      } else {
        p?.smile(900);
        say(replyText ?? pick(REPLIES[g.lang]));
      }
    };

    if (g.phase === "reh") {
      if (g.rehResult) return;
      const want = g.rehWants[g.rehIdx];
      if (w === want) {
        sfx.good();
        g.rehResult = "good";
        pop(T.good, "good", 540, 1030);
        doMotion(X.rehReplyAns);
      } else {
        sfx.miss();
        g.rehResult = "miss";
        pop(T.miss, "bad", 540, 1030);
      }
      g.rehResultAt = now;
      render();
      return;
    }

    if (g.phase === "live") {
      g.acts++;
      const target = g.chat.find((c) => c.state === "pending" && c.want === w);
      if (target) {
        target.state = "done";
        g.hits++;
        sfx.good();
        let reply: string | undefined;
        if (target.gift) {
          reply = T.thanksGift;
          addViewers(Math.round(rnd(60, 90)));
        } else if (target.phone) {
          reply = X.phoneThanks;
          addViewers(Math.round(rnd(50, 80)));
        } else {
          reply = target.ans;
          addViewers(Math.round(rnd(28, 62)));
        }
        doMotion(reply);
      } else if (pendingCount() > 0) {
        sfx.miss();
        addViewers(-Math.round(rnd(4, 9)));
        doMotion();
      } else {
        sfx.tap();
        addViewers(Math.round(rnd(3, 8)));
        doMotion();
      }
      render();
      return;
    }

    sfx.tap();
    doMotion();
    render();
  };

  const fixMic = () => {
    if (g.incident !== "mic") return;
    sfx.good();
    g.incident = null;
    g.micDone = true;
    g.acts++;
    addViewers(Math.round(rnd(70, 100)));
    puppet.current?.surprise(700);
    say(X.micFixed);
    render();
  };

  const troll = (kind: boolean) => {
    if (g.incident !== "troll") return;
    g.incident = null;
    g.trollDone = true;
    g.acts++;
    if (kind) {
      sfx.good();
      addViewers(Math.round(rnd(60, 90)));
      puppet.current?.smile(1600);
      say(X.kindReply);
    } else {
      sfx.tap();
      g.chat = g.chat.filter((c) => !c.troll);
      addViewers(Math.round(rnd(25, 40)));
      pushChat({ user: "NEXT", text: X.blocked, avatar: "🛡️", system: true });
    }
    render();
  };

  // ---------- main tick ----------
  useEffect(() => {
    const id = window.setInterval(() => {
      const g = G.current;
      const now = performance.now();
      g.pops = g.pops.filter((p) => now - p.at < 1300);
      if (g.bubble && now > g.bubble.until) g.bubble = null;

      if (g.phase === "cover" || g.phase === "debut" || g.phase === "end") {
        if (now > g.idleChatAt) {
          g.idleChatAt = now + rnd(2800, 4200);
          const c = randomChat(false);
          g.chat.push({ id: uid++, ...c });
          if (g.chat.length > 30) g.chat.splice(0, g.chat.length - 30);
        }
        if (g.phase === "debut" && now - nameTouchAt.current > DEBUT_IDLE_MS)
          toCover();
        if (
          g.phase === "end" &&
          now - g.endAt > END_IDLE_MS &&
          !document.querySelector(".vt-modal")
        )
          toCover();
      }

      if (g.phase === "reh") {
        if (g.rehResult && now - g.rehResultAt > 900) {
          g.rehIdx++;
          g.rehResult = null;
          if (g.rehIdx >= g.rehWants.length) toCount();
          else g.rehUntil = now + REH_MS;
        } else if (!g.rehResult && now > g.rehUntil) {
          sfx.miss();
          g.rehResult = "miss";
          g.rehResultAt = now;
        }
      }

      if (g.phase === "count") {
        const n = 3 - Math.floor((now - g.countAt) / 850);
        if (n !== g.countN) {
          g.countN = n;
          if (n > 0) sfx.tick();
        }
        if (n <= -1) toLive();
      }

      if (g.phase === "live") {
        const el = (now - g.liveAt) / 1000;
        g.left = Math.max(0, LIVE_SECONDS - el);
        // incidents
        if (!g.micDone && !g.incident && el > 32) {
          g.incident = "mic";
          g.incidentAt = now;
          sfx.alert();
          puppet.current?.surprise(900);
          for (let i = 0; i < 3; i++)
            pushChat({
              user: draw(CHAT_POOL[g.lang].users),
              text: draw(MIC_CHAT[g.lang]),
              avatar: pick(AVATARS),
            });
        }
        if (!g.trollDone && g.micDone && !g.incident && el > 62) {
          g.incident = "troll";
          g.incidentAt = now;
          sfx.alert();
          puppet.current?.surprise(900);
          g.trollText = draw(TROLL_LINE[g.lang]);
          pushChat({
            user: "???",
            text: g.trollText,
            avatar: "👾",
            troll: true,
          });
        }
        if (g.incident) {
          for (const c of g.chat)
            if (c.state === "pending" && c.until) c.until += 100;
          if (g.incident === "mic") {
            if (Math.random() < 0.5) addViewers(-2, false);
            if (now - g.incidentAt > 11000) {
              g.incident = null;
              g.micDone = true;
            }
          } else if (now - g.incidentAt > 12000) {
            g.incident = null;
            g.trollDone = true;
            g.chat = g.chat.filter((c) => !c.troll);
          }
        } else {
          if (Math.random() < 0.35) addViewers(1, false);
          // chat
          if (now > g.nextChatAt) {
            g.nextChatAt = now + rnd(1500, 2500);
            const allow = pendingCount() < 2 && Math.random() < 0.72;
            pushChat(randomChat(allow));
          }
          // gifts
          if (g.giftTimes.length && el > g.giftTimes[0]) {
            g.giftTimes.shift();
            g.gifts++;
            sfx.gift();
            addViewers(Math.round(rnd(40, 70)));
            pop("★", "gold", 870, 1000);
            pushChat({
              user: draw(CHAT_POOL[g.lang].users),
              text: draw(GIFT_LINES[g.lang]),
              avatar: "⭐",
              gift: true,
              want: "reply",
              state: "pending",
              until: now + PENDING_MS + 2000,
            });
          }
        }
        // expire pending
        for (const c of g.chat) {
          if (c.state === "pending" && c.until && now > c.until) {
            c.state = "miss";
            addViewers(-Math.round(rnd(8, 14)));
          }
        }
        if (g.left <= 0) toEnd();
      }
      setTick((n) => (n + 1) % 1e9);
    }, 100);
    return () => clearInterval(id);
  }, []);

  // ---------- camera ----------
  const toggleCam = async () => {
    unlockAudio();
    const p = puppet.current;
    const v = videoRef.current;
    if (!p || !v) return;
    if (camState === "on") {
      p.stopFace();
      setCamState("off");
      return;
    }
    setCamState("starting");
    const ok = await p.startFace(v);
    setCamState(ok ? "on" : "fail");
  };

  // ---------- language ----------
  const setLang = (l: Lang) => {
    sfx.tap();
    g.lang = l;
    g.name = NAMES[l][0];
    g.chat = g.chat.filter((c) => c.phone);
    const u = new URL(location.href);
    u.searchParams.set("lang", l);
    history.replaceState(null, "", u.toString());
    render();
  };

  // ---------- recording ----------
  /** Snapshot of the screen for the clip compositor (reads refs only, so stale closures are fine). */
  const clipState = (): ClipState => {
    const g = G.current;
    const T = DICTS[g.lang];
    const X = EXTRA[g.lang];
    const now = performance.now();
    const t = g.phase === "live" ? g.left : LIVE_SECONDS;
    const pend = new Set(
      g.chat.filter((c) => c.state === "pending" && c.want).map((c) => c.want),
    );
    return {
      title: T.title,
      liveLabel: T.live === "LIVE" ? "LIVE" : `LIVE ${T.live}`,
      viewersLabel: T.viewers,
      chatLabel: T.chat,
      giftTag: X.giftTag,
      youTag: X.you,
      camTag: X.camTag,
      timer: `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(Math.floor(t % 60)).padStart(2, "0")}`,
      hurry: g.phase === "live" && g.left < 10,
      viewers: g.phase === "live" || g.phase === "end" ? g.viewers : 0,
      chat: g.chat.slice(-6).map((c) => ({
        ...c,
        wantIcon: c.want ? WANT_ICON[c.want] : undefined,
      })),
      bubble: g.bubble
        ? g.phase === "live" && g.incident === "mic"
          ? X.muted
          : g.bubble.text
        : null,
      name: g.phase === "cover" || g.phase === "debut" ? "" : g.name,
      incident:
        g.phase === "live" && g.incident
          ? g.incident === "mic"
            ? T.incMicTitle
            : T.incTrollTitle
          : null,
      pops: g.pops.map((p) => ({
        text: p.text,
        x: p.x,
        y: p.y,
        age: now - p.at,
        tone: p.tone,
      })),
      buttons: (["smile", "wave", "reply"] as Want[]).map((w) => ({
        label: T[w],
        icon: WANT_ICON[w],
        tone: w,
        hint: g.phase === "live" && pend.has(w),
      })),
    };
  };

  /** Records the composed screen (and the sound effects) until stop() is called. */
  const makeRec = (
    withCam: boolean,
  ): null | { stop: () => Promise<Blob | null> } => {
    const c = canvasRef.current;
    if (!c || typeof MediaRecorder === "undefined") return null;
    const OW = 720;
    const OH = 1280;
    const out = document.createElement("canvas");
    out.width = OW;
    out.height = OH;
    const ctx = out.getContext("2d");
    const base = document.createElement("canvas");
    base.width = OW;
    base.height = OH;
    const bctx = base.getContext("2d");
    if (!ctx || !bctx) return null;
    const k = OH / STAGE_H;
    const assets = {
      bg: bgImg.current,
      logo: logoImg.current,
      char: c,
      charTop: CHAR_TOP,
      charH: CHAR_H,
      cam: withCam ? videoRef.current : null,
    };
    bctx.scale(k, k);
    drawClipBase(bctx, { title: DICTS[G.current.lang].title }, assets);
    ctx.scale(k, k);
    const types = [
      "video/mp4;codecs=avc1",
      "video/mp4",
      "video/webm;codecs=vp9",
      "video/webm",
    ];
    const mime = types.find((t) => MediaRecorder.isTypeSupported(t)) ?? "";
    const stream = out.captureStream(30);
    sfxStream()
      ?.getAudioTracks()
      .forEach((t) => stream.addTrack(t));
    let mr: MediaRecorder;
    try {
      mr = new MediaRecorder(stream, {
        ...(mime ? { mimeType: mime } : {}),
        videoBitsPerSecond: 1_200_000,
        audioBitsPerSecond: 64_000,
      });
    } catch {
      return null;
    }
    const chunks: Blob[] = [];
    mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    // a timer, not requestAnimationFrame: rAF stops when the window is covered, which would cut the clip short
    const draw = () => drawClipFrame(ctx, base, clipState(), assets);
    draw();
    const timer = window.setInterval(draw, 1000 / 30);
    mr.start(1000);
    return {
      stop: () =>
        new Promise<Blob | null>((res) => {
          clearInterval(timer);
          mr.onstop = () =>
            res(
              chunks.length
                ? new Blob(chunks, {
                    type: (mr.mimeType || mime || "video/webm").split(";")[0],
                  })
                : null,
            );
          if (mr.state === "inactive") mr.onstop(new Event("stop"));
          else mr.stop();
        }),
    };
  };

  // manual red dot (outside the live round)
  const startRec = () => {
    unlockAudio();
    if (clipRef.current) return;
    const r = makeRec(G.current.consent);
    if (!r) return;
    recRef.current = r;
    setRec({ on: true, startedAt: performance.now() });
    trackEvent("record", { lang: G.current.lang });
  };
  const stopRec = () => {
    const r = recRef.current;
    if (!r) return;
    recRef.current = null;
    setRec({ on: false, startedAt: 0 });
    void r.stop().then((blob) => {
      if (!blob) return;
      setVideoUrl((old) => {
        if (old) URL.revokeObjectURL(old);
        return URL.createObjectURL(blob);
      });
      setModal("video");
    });
  };

  // the take-home clip: records the whole live round and offers it on the score card (stays on the device)
  const startClip = () => {
    if (recRef.current) stopRec();
    clipRef.current?.stop();
    clipRef.current = makeRec(G.current.consent);
    setClip({ st: clipRef.current ? "rec" : "off" });
  };
  const finishClip = () => {
    const r = clipRef.current;
    clipRef.current = null;
    if (!r) return;
    setClip({ st: "up" });
    const round = G.current;
    void r.stop().then((blob) => {
      if (SELFTEST)
        (window as unknown as { __clipBlob: Blob | null }).__clipBlob = blob;
      if (G.current !== round) return; // player already gone
      if (!blob || blob.size < 50_000) {
        setClip({ st: "fail" });
        return;
      }
      setVideoUrl((old) => {
        if (old) URL.revokeObjectURL(old);
        return URL.createObjectURL(blob);
      });
      setClip({ st: "ok" });
      trackEvent("clip", { lang: round.lang, cam: round.consent });
    });
  };
  const dropClip = () => {
    void clipRef.current?.stop();
    clipRef.current = null;
    setClip({ st: "off" });
  };

  // ---------- share / wish ----------
  const inviteText = useMemo(() => {
    const url = new URL(location.pathname, location.origin);
    url.search = `?lang=${g.lang}`;
    return `${T.inviteText}\n${url.toString()}`;
  }, [g.lang, T.inviteText]);

  const doShare = async () => {
    sfx.tap();
    trackEvent("share", { lang: g.lang });
    if (navigator.share && isMobile()) {
      try {
        await navigator.share({ title: T.title, text: inviteText });
        return;
      } catch {
        /* fall back to the card */
      }
    }
    setCopied(false);
    setModal("share");
  };

  const submitWish = async () => {
    const r = await sendWish(wishText, g.lang);
    if (r === "blocked") {
      setWishMsg(X.blockedText);
      return;
    }
    setWishMsg(r === "ok" ? T.sent : X.wishLocal);
    setWishText("");
    trackEvent("wish", { lang: g.lang });
    window.setTimeout(() => {
      setModal(null);
      setWishMsg("");
    }, 1600);
  };

  // ---------- view ----------
  const now = performance.now();
  const timer = g.phase === "live" ? g.left : LIVE_SECONDS;
  const mm = String(Math.floor(timer / 60)).padStart(2, "0");
  const ss = String(Math.floor(timer % 60)).padStart(2, "0");
  const recSecs = rec.on ? Math.floor((now - rec.startedAt) / 1000) : 0;
  const chatShown = g.chat.slice(-6);
  const btnLock = g.phase === "live" && !!g.incident;
  const rehWant = g.phase === "reh" ? g.rehWants[g.rehIdx] : undefined;
  const rehAsk =
    rehWant === "smile"
      ? X.rehSmile
      : rehWant === "wave"
        ? X.rehWave
        : X.rehReply;
  const rehFrac =
    g.phase === "reh" && !g.rehResult
      ? Math.max(0, (g.rehUntil - now) / REH_MS)
      : 0;
  const pendingWants = new Set(
    g.chat.filter((c) => c.state === "pending").map((c) => c.want),
  );

  if (
    import.meta.env.DEV ||
    new URLSearchParams(location.search).has("selftest")
  )
    (window as unknown as { __vt: unknown }).__vt = { g, toEnd, render };
  return (
    <div className="vt-root">
      <div
        className="vt-stage"
        style={{
          transform: `scale(${scale})`,
          left: (innerWidth - W * scale) / 2,
          top: (innerHeight - H * scale) / 2,
        }}
      >
        <img className="vt-bg" src="./stream/bg.jpg" alt="" draggable={false} />
        <img
          className="vt-logo"
          src="./stream/next_logo.png"
          alt="NEXT！下一站，未來 2027新北國際教育博覽會"
          draggable={false}
        />
        <div className="vt-title">
          <div className="vt-title-dots">
            <i />
            <i />
            <i />
          </div>
          <svg className="vt-mic" viewBox="0 0 64 100" aria-hidden="true">
            <rect
              x="16"
              y="4"
              width="32"
              height="54"
              rx="16"
              fill="none"
              stroke="#fff"
              strokeWidth="6"
            />
            <g fill="#fff">
              <circle cx="27" cy="18" r="2.6" />
              <circle cx="37" cy="18" r="2.6" />
              <circle cx="32" cy="25" r="2.6" />
              <circle cx="24" cy="27" r="2.2" />
              <circle cx="40" cy="27" r="2.2" />
              <circle cx="27" cy="33" r="2.2" />
              <circle cx="37" cy="33" r="2.2" />
            </g>
            <path
              d="M6 44 a26 26 0 0 0 52 0"
              fill="none"
              stroke="#fff"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <path
              d="M32 70 v16 M18 92 h28"
              stroke="#fff"
              strokeWidth="6"
              strokeLinecap="round"
            />
          </svg>
          <div className="vt-title-txt">
            <b>VTuber</b>
            <span>{T.title.replace(/^VTuber\s*/, "")}</span>
          </div>
          <div className="vt-spark">
            <i />
            <i />
            <i />
          </div>
        </div>

        {/* character */}
        <div className="vt-char" style={{ top: CHAR_TOP, height: CHAR_H }}>
          <canvas
            ref={canvasRef}
            style={{
              width: W * scale,
              height: CHAR_H * scale,
              transform: `scale(${1 / scale})`,
              transformOrigin: "0 0",
            }}
          />
        </div>
        {loadErr && <div className="vt-err">{loadErr}</div>}

        {/* top bar */}
        <div className="vt-status">
          <div className={`vt-live ${g.phase === "live" ? "on" : ""}`}>
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M4 2.5 L17 10 L4 17.5 Z" fill="#fff" />
            </svg>
            <b>LIVE</b>
            {T.live !== "LIVE" && <span>{T.live}</span>}
          </div>
          <div
            className={`vt-timer ${g.phase === "live" && g.left < 10 ? "hurry" : ""}`}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle
                cx="12"
                cy="12"
                r="9.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
              />
              <path
                d="M12 6.5 V12 H16.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
            </svg>
            {mm}:{ss}
          </div>
        </div>
        <div className="vt-viewers">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M1.5 12 C5 5.5 19 5.5 22.5 12 C19 18.5 5 18.5 1.5 12 Z"
              fill="#fff"
            />
            <circle cx="12" cy="12" r="4.2" fill="#1d2f5e" />
            <circle cx="12" cy="12" r="1.8" fill="#fff" />
          </svg>
          <b>
            {(g.phase === "live" || g.phase === "end"
              ? g.viewers
              : 0
            ).toLocaleString()}
          </b>
          <span>{T.viewers}</span>
          <i className="vt-sep" />
          <button
            className={`vt-rec ${rec.on || clip.st === "rec" ? "on" : ""}`}
            onClick={() => (rec.on ? stopRec() : startRec())}
            aria-label={rec.on ? T.recStop : T.rec}
          >
            <i />
          </button>
        </div>
        {rec.on && (
          <div className="vt-rec-chip">
            ● {X.rec} {String(Math.floor(recSecs / 60)).padStart(2, "0")}:
            {String(recSecs % 60).padStart(2, "0")}
          </div>
        )}

        {/* chat */}
        <div className="vt-chat">
          <div className="vt-chat-head">
            <span className="vt-chat-icon">💬</span>
            <b>{T.chat}</b>
            <div className="vt-chat-dots">
              <i />
              <i />
              <i />
            </div>
          </div>
          <div className="vt-chat-list">
            {chatShown.map((c) => (
              <div
                key={c.id}
                className={[
                  "vt-msg",
                  c.gift ? "gift" : "",
                  c.troll ? "troll" : "",
                  c.system ? "sys" : "",
                  c.phone ? "phone" : "",
                  c.state ?? "",
                ].join(" ")}
              >
                {c.gift && (
                  <div className="vt-gift-tag">
                    <span>👑</span>
                    {X.giftTag}
                  </div>
                )}
                {c.system || c.troll ? (
                  <div className="vt-ava emo">{c.avatar}</div>
                ) : (
                  <div
                    className="vt-ava"
                    style={{ background: avaColor(c.user) }}
                  >
                    <svg viewBox="0 0 40 40" aria-hidden="true">
                      <circle cx="20" cy="15" r="7.5" fill="#fff" />
                      <path d="M6 36 C7 25 33 25 34 36 Z" fill="#fff" />
                    </svg>
                  </div>
                )}
                <div className="vt-msg-body">
                  {(c.phone || c.system || c.troll) && (
                    <div className="vt-msg-user">
                      {c.user}
                      {c.phone && <em>{T.phoneTag}</em>}
                    </div>
                  )}
                  <div className="vt-msg-text">{c.text}</div>
                </div>
                {c.state === "pending" && c.want && (
                  <div className="vt-want">{WANT_ICON[c.want]}</div>
                )}
                {c.state === "done" && <div className="vt-want ok">✓</div>}
              </div>
            ))}
          </div>
        </div>

        {/* name tag */}
        {(g.phase === "live" ||
          g.phase === "reh" ||
          g.phase === "count" ||
          g.phase === "end") && (
          <div className="vt-nametag">
            <span>{X.you}</span>
            {g.name}
          </div>
        )}

        {/* speech bubble */}
        {g.bubble && (
          <div className="vt-bubble" key={g.bubble.text}>
            {g.phase === "live" && g.incident === "mic"
              ? X.muted
              : g.bubble.text}
          </div>
        )}

        {/* pops */}
        {g.pops.map((p) => (
          <div
            key={p.id}
            className={`vt-pop ${p.tone}`}
            style={{
              left: p.x,
              top: p.y,
              opacity: 1 - (now - p.at) / 1300,
              transform: `translate(-50%, ${-(now - p.at) / 12}px)`,
            }}
          >
            {p.text}
          </div>
        ))}

        {/* buttons */}
        <div className="vt-buttons">
          {(["smile", "wave", "reply"] as Want[]).map((w) => (
            <button
              key={w}
              className={`vt-btn ${w} ${
                (g.phase === "live" && pendingWants.has(w)) || rehWant === w
                  ? "hint"
                  : ""
              }`}
              disabled={btnLock}
              onClick={() => act(w)}
            >
              <span className="vt-btn-ico">{WANT_ICON[w]}</span>
              {T[w]}
            </button>
          ))}
        </div>

        <div className="vt-foot">
          {X.source} ·{" "}
          <a
            href="https://github.com/willie12252-hue/vtuber-intern-streamer"
            target="_blank"
            rel="noreferrer"
          >
            source
          </a>
        </div>

        {/* ---------- phase overlays ---------- */}
        {g.phase === "cover" && (
          <div className="vt-cover-art" aria-hidden="true">
            <img src="/stream/cover.jpg" alt="" draggable={false} />
          </div>
        )}
        {g.phase === "cover" && (
          <div className="vt-panel vt-cover">
            <div className="vt-langs">
              {(Object.keys(LANG_LABEL) as Lang[]).map((l) => (
                <button
                  key={l}
                  className={l === g.lang ? "on" : ""}
                  onClick={() => setLang(l)}
                >
                  {LANG_LABEL[l]}
                </button>
              ))}
            </div>
            <p>{T.subtitle}</p>
            <div className="vt-cover-opts">
              <button className="vt-cam" onClick={() => void toggleCam()}>
                {camState === "on"
                  ? `📷 ${T.camOn}`
                  : camState === "fail"
                    ? `📷 ${X.camFail}`
                    : `📷 ${T.useCam}`}
              </button>
              <button
                className={`vt-consent ${g.consent ? "on" : ""}`}
                onClick={() => {
                  sfx.tap();
                  if (g.consent) {
                    g.consent = false;
                    render();
                  } else setModal("consent");
                }}
              >
                {g.consent ? `✅ ${X.consentOn}` : `🎥 ${X.consentBtn}`}
              </button>
            </div>
            <button
              className="vt-cta"
              onClick={() => {
                unlockAudio();
                sfx.tap();
                void bgm.start();
                setModal("how");
              }}
            >
              ▶ {T.start}
            </button>
          </div>
        )}

        {g.phase === "debut" && (
          <div className="vt-panel vt-debut">
            <h2>{T.debutTitle}</h2>
            <p>{T.debutHint}</p>
            <form
              className="vt-name-form"
              onSubmit={(e) => {
                e.preventDefault();
                submitName();
              }}
            >
              <input
                className={nameErr ? "vt-name-in bad" : "vt-name-in"}
                value={nameDraft}
                maxLength={10}
                placeholder={T.namePh}
                autoComplete="off"
                enterKeyHint="done"
                onFocus={() => (nameTouchAt.current = performance.now())}
                onChange={(e) => {
                  nameTouchAt.current = performance.now();
                  setNameErr(false);
                  setNameDraft(e.target.value);
                }}
              />
              <div className="vt-name-count">
                {nameErr ? T.nameBad : `${[...nameDraft].length} / 10`}
              </div>
              <button type="submit" className="vt-cta">
                {T.nameGo}
              </button>
            </form>
          </div>
        )}

        {g.phase === "reh" && rehWant && (
          <div className="vt-reh">
            <div className="vt-reh-title">
              {T.rehTitle} · {g.rehIdx + 1}/3
            </div>
            <div className="vt-reh-ask">
              {T.rehWant}
              <b>{rehAsk}</b>
            </div>
            <div className="vt-reh-hint">{T.rehHint}</div>
            <div className="vt-reh-bar">
              <i style={{ width: `${rehFrac * 100}%` }} />
            </div>
            {g.rehResult && (
              <div className={`vt-reh-res ${g.rehResult}`}>
                {g.rehResult === "good" ? T.good : T.miss}
              </div>
            )}
          </div>
        )}

        {g.phase === "count" && (
          <div className="vt-count" key={g.countN}>
            {g.countN > 0 ? g.countN : "GO!"}
            <small>{T.countdown}</small>
          </div>
        )}

        {g.phase === "live" && now - g.liveAt < 5000 && (
          <div className="vt-tip">{X.tapHint}</div>
        )}

        {g.phase === "live" && g.incident === "mic" && (
          <div className="vt-panel vt-incident">
            <h2>{T.incMicTitle}</h2>
            <p>{T.incMicHint}</p>
            <button className="vt-cta" onClick={fixMic}>
              {T.micOn}
            </button>
          </div>
        )}
        {g.phase === "live" && g.incident === "troll" && (
          <div className="vt-panel vt-incident">
            <h2>{T.incTrollTitle}</h2>
            <p>
              「{g.trollText}」 {T.incTrollHint}
            </p>
            <div className="vt-row">
              <button className="vt-cta" onClick={() => troll(true)}>
                {T.kind}
              </button>
              <button className="vt-cta alt" onClick={() => troll(false)}>
                {T.block}
              </button>
            </div>
          </div>
        )}

        {g.phase === "end" && (
          <div className="vt-panel vt-end">
            <h2>{T.endTitle}</h2>
            <div className="vt-end-name">{g.name}</div>
            <div className="vt-stats">
              {[
                [g.peak.toLocaleString(), T.peak],
                [String(g.acts), T.acts],
                [String(g.gifts), T.gifts],
              ].map(([v, lab], k) => {
                const n = v.replace(/,/g, "").length;
                const w = Math.min(46, Math.floor((206 - (v.length - n) * 16) / n) - 5);
                return (
                  <div key={k}>
                    <SplitFlap text={v} pool="0123456789" start={350 + k * 160} cellDelay={90} flipMs={140} steps={[3, 4]} w={w} h={Math.round(w * 1.42)} fz={Math.round(w * 1.1)} />
                    <span>{lab}</span>
                  </div>
                );
              })}
            </div>
            <div className="vt-rank">
              <span>{T.rank}</span>
              {(() => {
                const t = rank();
                const n = Array.from(t).length;
                const cjk = /[\u3040-\u9fff\uac00-\ud7af]/.test(t);
                const w = Math.min(104, Math.floor(712 / n) - 8);
                const pool = cjk ? Array.from(new Set(Array.from(T.r1 + T.r2 + T.r3 + "未來站超新星"))).join("") : "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
                return <SplitFlap text={cjk ? t : t.toUpperCase()} pool={pool} start={1500} cellDelay={130} flipMs={160} steps={[3, 4]} w={w} h={Math.round(w * 1.25)} fz={Math.round(w * (cjk ? 0.78 : 0.95))} />;
              })()}
            </div>
            <div className="vt-expo">📍 {T.expoTeaser}</div>
            {clip.st !== "off" && clip.st !== "rec" && (
              <button
                type="button"
                className={`vt-clip ${clip.st}`}
                disabled={clip.st !== "ok"}
                onClick={() => videoUrl && setModal("video")}
              >
                <div className="vt-clip-ph">
                  {clip.st === "ok" ? "🎬" : clip.st === "up" ? "⏳" : "😢"}
                </div>
                <div className="vt-clip-txt">
                  <b>
                    {clip.st === "ok"
                      ? X.clipTitle
                      : clip.st === "up"
                        ? X.clipUp
                        : X.clipFail}
                  </b>
                  {clip.st === "ok" && <span>{X.clipNote}</span>}
                </div>
              </button>
            )}
            <div className="vt-row">
              <button
                className="vt-cta"
                onClick={() => {
                  sfx.tap();
                  g.phase = "debut";
                  render();
                }}
              >
                ↻ {T.again}
              </button>
              <button className="vt-cta alt" onClick={() => void doShare()}>
                ✉ {T.share}
              </button>
            </div>
            <button
              className="vt-link"
              onClick={() => {
                setWishMsg("");
                setModal("wish");
              }}
            >
              💡 {T.wish}
            </button>
          </div>
        )}

        {/* ---------- modals ---------- */}
        {modal === "share" && (
          <div className="vt-modal" onClick={() => setModal(null)}>
            <div className="vt-card" onClick={(e) => e.stopPropagation()}>
              <h2>{T.share}</h2>
              <div className="vt-share-card">
                <img
                  className="vt-share-logo"
                  src="./stream/next_logo.png"
                  alt=""
                />
                <div className="vt-share-text">{T.inviteText}</div>
                <div className="vt-share-score">
                  {g.name} · {rank()} · {g.peak.toLocaleString()} {T.viewers}
                </div>
                {shareQr && (
                  <img className="vt-share-qr" src={shareQr} alt="" />
                )}
                <div className="vt-share-scan">{X.scanInvite}</div>
              </div>
              <div className="vt-row">
                <button
                  className="vt-cta"
                  onClick={() => {
                    void navigator.clipboard
                      ?.writeText(inviteText)
                      .then(() => setCopied(true));
                  }}
                >
                  {copied ? T.copied : T.copy}
                </button>
                <button className="vt-cta alt" onClick={() => setModal(null)}>
                  {T.close}
                </button>
              </div>
            </div>
          </div>
        )}

        {modal === "consent" && (
          <div className="vt-modal" onClick={() => setModal(null)}>
            <div
              className="vt-card vt-consent-card"
              onClick={(e) => e.stopPropagation()}
            >
              <h2>🎥 {X.consentTitle}</h2>
              <ol>
                {X.consentBody.split("\n").map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ol>
              <div className="vt-row">
                <button
                  className="vt-cta"
                  onClick={() => {
                    sfx.good();
                    G.current.consent = true;
                    setModal(null);
                    if (camState !== "on") void toggleCam();
                    trackEvent("consent", { lang: G.current.lang });
                  }}
                >
                  {X.agree}
                </button>
                <button
                  className="vt-cta alt"
                  onClick={() => {
                    sfx.tap();
                    G.current.consent = false;
                    setModal(null);
                  }}
                >
                  {X.noThanks}
                </button>
              </div>
            </div>
          </div>
        )}

        {modal === "wish" && (
          <div className="vt-modal" onClick={() => setModal(null)}>
            <div className="vt-card" onClick={(e) => e.stopPropagation()}>
              <h2>💡 {T.wish}</h2>
              <p>{T.wishHint}</p>
              <textarea
                value={wishText}
                maxLength={120}
                onChange={(e) => setWishText(e.target.value)}
              />
              {wishMsg && <div className="vt-note">{wishMsg}</div>}
              <div className="vt-row">
                <button
                  className="vt-cta"
                  disabled={!wishText.trim()}
                  onClick={() => void submitWish()}
                >
                  {T.send}
                </button>
                <button className="vt-cta alt" onClick={() => setModal(null)}>
                  {T.close}
                </button>
              </div>
            </div>
          </div>
        )}

        {modal === "how" && (
          <div className="vt-modal" onClick={() => setModal(null)}>
            <div
              className="vt-card vt-how-card"
              onClick={(e) => e.stopPropagation()}
            >
              <h2>{X.howTitle}</h2>
              <ol className="vt-how">
                {X.howSteps.split("\n").map((line) => {
                  const [icon, head, body] = line.split("|");
                  return (
                    <li key={head}>
                      <span className="vt-how-ic">{icon}</span>
                      <div>
                        <b>{head}</b>
                        <span>{body}</span>
                      </div>
                    </li>
                  );
                })}
              </ol>
              <button
                className="vt-cta"
                onClick={() => {
                  setModal(null);
                  start();
                }}
              >
                ▶ {X.howGo}
              </button>
            </div>
          </div>
        )}
        {modal === "video" && videoUrl && (
          <div className="vt-modal" onClick={() => setModal(null)}>
            <div className="vt-card" onClick={(e) => e.stopPropagation()}>
              <h2>{T.recSaved}</h2>
              <video
                className="vt-video"
                src={videoUrl}
                controls
                playsInline
                autoPlay
                muted
              />
              <div className="vt-row">
                <a
                  className="vt-cta"
                  href={videoUrl}
                  download={`vtuber-${Date.now()}.${videoUrl && (recMime() || "webm")}`}
                >
                  ⬇ {T.download}
                </a>
                <button className="vt-cta alt" onClick={() => setModal(null)}>
                  {T.close}
                </button>
              </div>
            </div>
          </div>
        )}

        {homeTip && (
          <div className="vt-home">
            <b>📲 {T.addHome}</b>
            {homeTip === "ios" ? (
              <span>{T.addHomeIos}</span>
            ) : (
              <button
                className="vt-cta small"
                onClick={() => {
                  void installEvt.current?.prompt();
                  setHomeTip(null);
                }}
              >
                {T.addHomeBtn}
              </button>
            )}
            <button className="vt-link" onClick={() => setHomeTip(null)}>
              {T.later}
            </button>
          </div>
        )}
      </div>
      <video ref={videoRef} className="vt-hidden-video" playsInline muted />
    </div>
  );
}

const CHAR_TOP = 430;
const CHAR_H = 1320;

function recMime(): string {
  if (typeof MediaRecorder === "undefined") return "webm";
  return MediaRecorder.isTypeSupported("video/mp4") ? "mp4" : "webm";
}
