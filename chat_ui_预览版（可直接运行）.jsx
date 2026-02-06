import React, { useEffect, useMemo, useRef, useState } from "react";

// ✅ 零依赖版本：不依赖 tailwind / framer-motion / lucide-react，保证在 ChatGPT React 预览里直接跑

const MODELS = [
  { id: "fast", name: "通用 · 快速", desc: "日常对话 / 写作 / 总结" },
  { id: "reason", name: "深度思考", desc: "更强推理 / 复杂问题" },
  { id: "code", name: "代码助手", desc: "编程 / 调试 / 生成" },
];

const SUGGESTIONS = [
  "哪些习惯能提升睡眠质量？",
  "生成独一无二的新年贺图",
  "为什么国宴多用淮扬菜？",
  "写一篇吸睛的公众号文章",
  "帮我把需求写成 PRD",
  "根据接口文档生成 Java 测试用例",
];

const AGENTS = [
  { id: "complaint", name: "投诉分析助手", emoji: "✨" },
  { id: "qa", name: "测试助手", emoji: "🤖" },
  { id: "prompt", name: "提示词模版", emoji: "🧠" },
];

const MENU_ITEMS = [
  { id: "pin", label: "置顶" },
  { id: "rename", label: "重命名" },
  { id: "delete", label: "删除", danger: true },
];

function cn(...xs) {
  return xs.filter(Boolean).join(" ");
}

function useOutsideClick(open, onClose) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (!ref.current) return;
      if (!ref.current.contains(e.target)) onClose?.();
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open, onClose]);
  return ref;
}

function IconButton({ title, onClick, children }) {
  return (
    <button className="iconBtn" title={title} onClick={onClick} type="button">
      {children}
    </button>
  );
}

function Pill({ active, onClick, children }) {
  return (
    <button className={cn("pill", active && "pillActive")} onClick={onClick} type="button">
      {children}
    </button>
  );
}

function Chip({ onClick, children }) {
  return (
    <button className="chip" onClick={onClick} type="button">
      {children}
    </button>
  );
}

function Avatar({ kind }) {
  const isUser = kind === "user";
  return (
    <div className={cn("avatar", isUser ? "avatarUser" : "avatarAI")}
      aria-label={isUser ? "用户" : "助手"}
    >
      <div className={cn("avatarInner", isUser ? "avatarInnerUser" : "avatarInnerAI")}>
        {isUser ? "你" : "AI"}
      </div>
    </div>
  );
}

function Bubble({ kind, text, meta }) {
  const isUser = kind === "user";
  return (
    <div className={cn("row", isUser ? "rowUser" : "rowAI")}>
      {!isUser && <Avatar kind="assistant" />}
      <div className={cn("bubbleWrap", isUser && "bubbleWrapUser")}>
        <div className={cn("bubble", isUser ? "bubbleUser" : "bubbleAI")}>
          {(() => {
            const lines = String(text).split("\n");
            return lines.map((line, i) => (
              <React.Fragment key={i}>
                {line}
                {i === lines.length - 1 ? null : <br />}
              </React.Fragment>
            ));
          })()}
        </div>
        {meta ? <div className={cn("meta", isUser && "metaUser")}>{meta}</div> : null}
      </div>
      {isUser && <Avatar kind="user" />}
    </div>
  );
}

function Dropdown({ open, onClose, children }) {
  const ref = useOutsideClick(open, onClose);
  if (!open) return null;
  return (
    <div className="dropdown" ref={ref}>
      <div className="dropdownCard">{children}</div>
    </div>
  );
}

// ✅ 轻量“测试”：运行时断言（在预览环境里可帮助快速发现明显错误）
function runSanityChecks() {
  try {
    console.assert(cn("a", "", "b") === "a b", "cn() should join truthy class names");
    console.assert(MODELS.length >= 1, "MODELS should not be empty");
    console.assert(AGENTS.length >= 1, "AGENTS should not be empty");
  } catch {
    // ignore
  }
}

export default function App() {
  useEffect(() => {
    runSanityChecks();
  }, []);

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [historyOpen, setHistoryOpen] = useState(true);
  const [menu, setMenu] = useState({ open: false, chatId: null, x: 0, y: 0 });
  const [activeAgent, setActiveAgent] = useState("qa");
  const [modelId, setModelId] = useState("reason");
  const [modelOpen, setModelOpen] = useState(false);
  const [search, setSearch] = useState("");

  const [toggles, setToggles] = useState({
    deep: true,
    image: false,
    video: false,
    code: false,
    translate: false,
  });

  const [draft, setDraft] = useState("");
  const [isThinking, setIsThinking] = useState(false);

  const model = useMemo(() => MODELS.find((m) => m.id === modelId) ?? MODELS[0], [modelId]);
  const agent = useMemo(() => AGENTS.find((a) => a.id === activeAgent) ?? AGENTS[0], [activeAgent]);

  const [chats, setChats] = useState(() => {
    const hhmm = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    return [
      { id: "c1", title: "接口测试讨论", updatedAt: hhmm, pinned: false },
      { id: "c2", title: "MCP 设计方案", updatedAt: hhmm, pinned: true },
      { id: "c3", title: "安卓自动化", updatedAt: hhmm, pinned: false },
    ];
  });
  const [activeChatId, setActiveChatId] = useState("c2");

  const [messages, setMessages] = useState(() => [
    {
      id: "m0",
      kind: "assistant",
      text: `你好～我可以帮你做：需求拆解、页面原型、测试用例生成、MCP 工具设计等。\n\n你可以点下面的建议问题，或者直接输入。`,
      meta: `已选模型：${MODELS.find((m) => m.id === "reason")?.name ?? "深度思考"}`,
    },
  ]);

  const listRef = useRef(null);
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages.length, isThinking]);

  const filteredChats = useMemo(() => {
    const s = search.trim();
    const list = !s ? chats : chats.filter((c) => c.title.includes(s));
    return [...list].sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [chats, search]);

  function newChat() {
    const hhmm = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const id = `c_${Math.random().toString(16).slice(2)}`;
    setChats((prev) => [{ id, title: "新对话", updatedAt: hhmm, pinned: false }, ...prev]);
    setActiveChatId(id);
    setMessages([
      {
        id: "m0",
        kind: "assistant",
        text: `新对话已创建 ✅\n\n你可以直接输入需求，或点下面的建议问题快速开始。`,
        meta: `已选模型：${model.name}`,
      },
    ]);
    setDraft("");
  }

  function send(text) {
    const t = (text ?? "").trim();
    if (!t || isThinking) return;

    const hhmm = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    setMessages((prev) => [...prev, { id: `u_${Date.now()}`, kind: "user", text: t, meta: hhmm }]);
    setDraft("");
    setIsThinking(true);

    const features = [
      toggles.deep ? "深度思考" : null,
      toggles.image ? "图像" : null,
      toggles.video ? "视频" : null,
      toggles.code ? "编程" : null,
      toggles.translate ? "翻译" : null,
    ].filter(Boolean);

    window.setTimeout(() => {
      const reply =
        `收到，我用「${agent.name}」+「${model.name}」来处理。\n\n` +
        `✅ 我会做：\n` +
        `1) 复述目标并拆解可交付项\n` +
        `2) 给你可直接用的结构/代码骨架\n` +
        `3) 补充测试点/边界情况\n\n` +
        `📌 当前开启：${features.length ? features.join(" / ") : "无"}。\n` +
        `你把“接口文档/字段/交互细节”贴出来，我就能对齐成可落地版本。`;

      setMessages((prev) => [
        ...prev,
        { id: `a_${Date.now()}`, kind: "assistant", text: reply, meta: "演示回复 · 可替换为真实接口" },
      ]);
      setIsThinking(false);
    }, 520);

    setChats((prev) => prev.map((c) => (c.id === activeChatId ? { ...c, updatedAt: hhmm } : c)));
  }

  function clearChat() {
    setMessages([
      {
        id: "m0",
        kind: "assistant",
        text: `已清空对话 ✅\n\n你可以直接输入需求，或点建议问题快速开始。`,
        meta: `已选模型：${model.name}`,
      },
    ]);
  }

  function openMenu(e, chatId) {
    e.preventDefault();
    e.stopPropagation();
    setMenu({ open: true, chatId, x: e.clientX, y: e.clientY });
  }

  function closeMenu() {
    setMenu((m) => ({ ...m, open: false, chatId: null }));
  }

  function onMenuAction(actionId) {
    const chatId = menu.chatId;
    if (!chatId) return;

    if (actionId === "pin") {
      setChats((prev) => prev.map((c) => (c.id === chatId ? { ...c, pinned: !c.pinned } : c)));
    }

    if (actionId === "rename") {
      const current = chats.find((c) => c.id === chatId)?.title ?? "";
      const next = window.prompt("重命名对话", current);
      if (next && next.trim()) {
        setChats((prev) => prev.map((c) => (c.id === chatId ? { ...c, title: next.trim() } : c)));
      }
    }

    if (actionId === "delete") {
      const ok = window.confirm("确认删除该对话？");
      if (ok) {
        const remaining = chats.filter((c) => c.id !== chatId);
        setChats(remaining);
        if (chatId === activeChatId) {
          const nextId = remaining[0]?.id;
          if (nextId) setActiveChatId(nextId);
        }
      }
    }

    closeMenu();
  }

  useEffect(() => {
    if (!menu.open) return;
    const handler = () => closeMenu();
    window.addEventListener("mousedown", handler);
    window.addEventListener("scroll", handler, true);
    return () => {
      window.removeEventListener("mousedown", handler);
      window.removeEventListener("scroll", handler, true);
    };
  }, [menu.open]);

  return (
    <div className="page">
      <style>{css}</style>

      {/* 右键菜单（...） */}
      {menu.open ? (
        <div className="ctx" style={{ left: menu.x, top: menu.y }}>
          {MENU_ITEMS.map((it) => (
            <button
              key={it.id}
              type="button"
              className={it.danger ? "danger" : ""}
              onClick={() => onMenuAction(it.id)}
            >
              {it.id === "pin"
                ? chats.find((c) => c.id === menu.chatId)?.pinned
                  ? "取消置顶"
                  : "置顶"
                : it.label}
            </button>
          ))}
        </div>
      ) : null}

      <div className="shell">
        {/* Sidebar */}
        <div className={cn("sidebar", !sidebarOpen && "sidebarClosed")}>
          <div className="sidebarInner">
            <div className="sbTop">
              <div className="brand">
                <div className="brandAvatar" aria-hidden>
                  <div className="brandAvatarInner">🤖</div>
                </div>
                <div>
                  <div className="brandTitle">智能小助手</div>
                </div>
              </div>
              <IconButton
                title={sidebarOpen ? "收起" : "展开"}
                onClick={() => setSidebarOpen((v) => !v)}
              >
                {sidebarOpen ? "⟨" : "⟩"}
              </IconButton>
            </div>

            <div className="sbActionRow">
              <button className="sbAction" onClick={newChat} title="新对话" type="button">
                <span className="sbActionIcon">＋</span>
                <span className="sbActionText">新对话</span>
              </button>
            </div>

            <div className="sbActionRow">
              <div className="sbAction" title="搜索">
                <span className="sbActionIcon">⌕</span>
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="搜索"
                />
              </div>
            </div>

            <div className="sbSection">
              <div className="sbSectionTitle">助手</div>
              <div className="agentList">
                {AGENTS.map((a) => {
                  const active = a.id === activeAgent;
                  return (
                    <button
                      key={a.id}
                      className={cn("agentItem", active && "agentItemActive")}
                      onClick={() => setActiveAgent(a.id)}
                      type="button"
                    >
                      <div className={cn("agentIcon", active && "agentIconActive")}>{a.emoji}</div>
                      <div className="agentMeta">
                        <div className="agentName">{a.name}</div>
                        <div className="agentDesc">快捷能力 · 可扩展</div>
                      </div>
                      {active ? <div className="agentCheck">✓</div> : null}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="sbSection sbSectionGrow">
              <button className="sbSectionTitleBtn" onClick={() => setHistoryOpen((v) => !v)} type="button">
                <span>历史对话</span>
                <span className={cn("chev", historyOpen && "chevOpen")}>▾</span>
              </button>

              {historyOpen ? (
                <div className="chatList">
                  {filteredChats.map((c) => {
                    const active = c.id === activeChatId;
                    return (
                      <div
                        key={c.id}
                        className={cn("chatItem", active && "chatItemActive")}
                        role="button"
                        tabIndex={0}
                        onClick={() => setActiveChatId(c.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") setActiveChatId(c.id);
                        }}
                      >
                        <div className={cn("dot", active && "dotActive")} />
                        <div className="chatTitle" title={c.title}>
                          {c.title}
                        </div>
                        <button
                          className="moreBtn"
                          type="button"
                          title="更多"
                          onClick={(e) => openMenu(e, c.id)}
                        >
                          ⋯
                        </button>
                      </div>
                    );
                  })}
                  {!filteredChats.length ? <div className="empty">没有匹配的对话</div> : null}
                </div>
              ) : (
                <div className="historyCollapsed">已折叠</div>
              )}
            </div>

            <div className="sbFooter">
              <div className="user">
                <div className="userDot" />
                用户 518861
              </div>
              <div className="ver">v0.2</div>
            </div>
          </div>
        </div>

        {/* Main */}
        <div className="main">
          <div className="topbar">
            <div className="topLeft">
              {!sidebarOpen ? (
                <IconButton title="展开侧边栏" onClick={() => setSidebarOpen(true)}>
                  ☰
                </IconButton>
              ) : null}

              <div className="modelWrap">
                <button className="modelLink" onClick={() => setModelOpen((v) => !v)} type="button">
                  <span className="modelLinkTitle">模型</span>
                  <span className="modelLinkName">{model.name}</span>
                  <span className="caret">▾</span>
                </button>

                <Dropdown open={modelOpen} onClose={() => setModelOpen(false)}>
                  <div className="ddHeader">
                    <div className="ddTitle">选择模型</div>
                    <div className="ddSub">用于演示 UI（可接入真实后端）</div>
                  </div>
                  <div className="ddBody">
                    {MODELS.map((m) => {
                      const active = m.id === modelId;
                      return (
                        <button
                          key={m.id}
                          className={cn("ddItem", active && "ddItemActive")}
                          type="button"
                          onClick={() => {
                            setModelId(m.id);
                            setModelOpen(false);
                          }}
                        >
                          <div className={cn("ddBadge", active && "ddBadgeActive")}>🧩</div>
                          <div className="ddText">
                            <div className="ddName">
                              {m.name} {active ? "✓" : ""}
                            </div>
                            <div className="ddDesc">{m.desc}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </Dropdown>
              </div>
            </div>

            <button className="homeBtn" title="回主页" onClick={() => {}} type="button">
              ⌂
            </button>
          </div>

          <div className="content">
            <div className="container">
              {/* 保留占位（不显示欢迎卡片） */}
              {messages.length <= 1 ? <div className="welcomeHidden" /> : null}

              <div className="chatCard">
                <div className="chatHeader">
                  <div className="chatHeaderLeft">
                    <div className="chatHeaderMark" />
                    <div>
                      <div className="chatHeaderTitle">对话 · {model.name}</div>
                      <div className="chatHeaderSub">{agent.name} · 演示模式</div>
                    </div>
                  </div>

                  <div className="toggleRow right">
                    <Pill active={toggles.code} onClick={() => setToggles((p) => ({ ...p, code: !p.code }))}>
                      💻 编程
                    </Pill>
                    <Pill active={toggles.translate} onClick={() => setToggles((p) => ({ ...p, translate: !p.translate }))}>
                      🌐 翻译
                    </Pill>
                    <IconButton title="更多" onClick={() => {}}>
                      ⋯
                    </IconButton>
                  </div>
                </div>

                <div className="chatBody" ref={listRef}>
                  {messages.map((m) => (
                    <Bubble key={m.id} kind={m.kind} text={m.text} meta={m.meta} />
                  ))}

                  {isThinking ? (
                    <div className="row rowAI">
                      <Avatar kind="assistant" />
                      <div className="bubbleWrap">
                        <div className="bubble bubbleAI">
                          <span className="dotPulse" /> 正在思考…
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className="chatInputWrap">
                  {/* 建议问题（仅在“新对话/只有欢迎消息”时显示） */}
                  {messages.length <= 1 ? (
                    <div className="chips">
                      {SUGGESTIONS.map((s) => (
                        <Chip key={s} onClick={() => send(s)}>
                          {s}
                        </Chip>
                      ))}
                    </div>
                  ) : null}

                  <div className="chatInput">
                    <textarea
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          send(draft);
                        }
                      }}
                      placeholder="有什么可以帮你的吗？"
                      rows={1}
                    />

                    <button
                      className={cn("sendBtn", (!draft.trim() || isThinking) && "sendBtnDisabled")}
                      onClick={() => send(draft)}
                      disabled={!draft.trim() || isThinking}
                      type="button"
                    >
                      发送 ➤
                    </button>
                  </div>

                  <div className="inputFooter">
                    <div className="toolRow">
                      <Pill active={toggles.deep} onClick={() => setToggles((p) => ({ ...p, deep: !p.deep }))}>
                        🧠 深度思考
                      </Pill>
                      <Pill active={toggles.image} onClick={() => setToggles((p) => ({ ...p, image: !p.image }))}>
                        🖼️ 图像
                      </Pill>
                      <Pill active={toggles.video} onClick={() => setToggles((p) => ({ ...p, video: !p.video }))}>
                        🎬 视频
                      </Pill>
                      <Pill active={toggles.code} onClick={() => setToggles((p) => ({ ...p, code: !p.code }))}>
                        💻 编程
                      </Pill>
                      <Pill active={toggles.translate} onClick={() => setToggles((p) => ({ ...p, translate: !p.translate }))}>
                        🌐 翻译
                      </Pill>
                    </div>
                    <div className="rightFoot">
                      <span className="hint">✨ 演示 UI：可接 MCP / 真实模型</span>
                      <button className="link" onClick={clearChat} type="button">
                        清空
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const css = `
  :root{
    --bg1: rgba(99,102,241,.18);
    --bg2: rgba(236,72,153,.16);
    --bg3: rgba(14,165,233,.12);
    --card: rgba(255,255,255,.62);
    --ring: rgba(15,23,42,.08);
    --text: #0f172a;
    --muted: rgba(15,23,42,.62);
    --muted2: rgba(15,23,42,.48);
    --shadow: 0 18px 60px rgba(2,6,23,.08);
  }

  *{ box-sizing: border-box; }
  html, body{ height:100%; margin:0; font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Segoe UI", Roboto, Helvetica, Arial; color: var(--text);} 

  .page{
    min-height: 100vh;
    background:
      radial-gradient(1200px circle at 20% 10%, var(--bg1), transparent 60%),
      radial-gradient(900px circle at 80% 20%, var(--bg2), transparent 55%),
      radial-gradient(1000px circle at 60% 90%, var(--bg3), transparent 60%),
      #f7f8fb;
  }

  .shell{ height:100vh; display:flex; }

  .sidebar{
    width: 300px;
    transition: width .22s ease;
    border-right: 1px solid var(--ring);
    background: rgba(255,255,255,.55);
    backdrop-filter: blur(14px);
  }
  .sidebarClosed{ width: 0; overflow: hidden; }
  .sidebarInner{ height:100%; padding: 14px; display:flex; flex-direction: column; gap: 12px; }

  .sbTop{ display:flex; align-items:center; justify-content: space-between; gap: 10px; }

  .brand{ display:flex; align-items:center; gap: 10px; }
  .brandAvatar{
    height: 36px; width: 36px; border-radius: 16px;
    background: rgba(15,23,42,.06);
    border: 1px solid rgba(15,23,42,.08);
    display:flex; align-items:center; justify-content:center;
    box-shadow: 0 10px 26px rgba(2,6,23,.05);
  }
  .brandAvatarInner{
    height: 28px; width: 28px; border-radius: 14px;
    background: linear-gradient(135deg, #4f46e5, #d946ef);
    display:flex; align-items:center; justify-content:center;
    color: white;
    font-size: 14px;
  }
  .brandTitle{ font-weight: 800; font-size: 14px; }

  .iconBtn{
    height: 34px; width: 34px; border-radius: 14px;
    border: 1px solid var(--ring);
    background: rgba(255,255,255,.66);
    cursor:pointer;
    transition: transform .12s ease, background .12s ease;
  }
  .iconBtn:hover{ background: rgba(255,255,255,.85); transform: translateY(-1px); }

  /* 精简动作行：图标 + 文本 */
  .sbActionRow{ display:flex; }
  .sbAction{
    width: 100%;
    height: 42px;
    border-radius: 18px;
    border: 1px solid rgba(15,23,42,.08);
    background: rgba(255,255,255,.66);
    padding: 0 12px;
    display:flex;
    align-items:center;
    gap: 10px;
  }
  .sbAction input{ border:0; outline:none; background:transparent; width:100%; font-size: 13px; }
  .sbActionIcon{ width: 18px; display:inline-flex; justify-content:center; color: rgba(15,23,42,.65); }
  .sbActionText{ font-weight: 750; font-size: 13px; }

  .sbSection{ display:flex; flex-direction: column; gap: 10px; }
  .sbSectionGrow{ flex: 1; overflow: hidden; }

  .sbSectionTitle{ font-size: 12px; color: var(--muted2); font-weight: 700; }
  .sbSectionTitleBtn{
    width: 100%;
    display:flex;
    align-items:center;
    justify-content: space-between;
    border: 0;
    background: transparent;
    padding: 0;
    font-size: 12px;
    color: var(--muted2);
    font-weight: 800;
    cursor: pointer;
  }
  .chev{ opacity: .75; transition: transform .15s ease; }
  .chevOpen{ transform: rotate(180deg); }

  .agentList{ display:flex; flex-direction: column; gap: 8px; }
  .agentItem{
    width: 100%;
    border-radius: 18px;
    border: 1px solid var(--ring);
    background: rgba(255,255,255,.56);
    padding: 10px;
    display:flex;
    align-items:center;
    gap: 10px;
    cursor:pointer;
    transition: transform .12s ease, background .12s ease;
  }
  .agentItem:hover{ background: rgba(255,255,255,.78); transform: translateY(-1px); }
  .agentItemActive{ background: rgba(255,255,255,.88); box-shadow: 0 12px 30px rgba(2,6,23,.06); }

  .agentIcon{
    height: 34px; width: 34px;
    border-radius: 16px;
    display:flex; align-items:center; justify-content:center;
    background: rgba(15,23,42,.06);
    font-size: 16px;
  }
  .agentIconActive{ background: linear-gradient(135deg, #4f46e5, #d946ef); color: white; }
  .agentMeta{ flex: 1; min-width: 0; }
  .agentName{ font-size: 13px; font-weight: 800; }
  .agentDesc{ font-size: 12px; color: var(--muted2); margin-top: 2px; }
  .agentCheck{ font-weight: 900; }

  .chatList{ flex: 1; overflow:auto; padding-right: 4px; display:flex; flex-direction: column; gap: 6px; }

  /* ChatGPT风格：更精简，一行 + 更多 */
  .chatItem{
    width:100%;
    border-radius: 14px;
    border: 1px solid rgba(15,23,42,.06);
    background: rgba(255,255,255,.55);
    padding: 10px 10px;
    display:flex;
    align-items:center;
    gap: 10px;
    cursor:pointer;
    transition: background .12s ease;
  }
  .chatItem:hover{ background: rgba(255,255,255,.78); }
  .chatItemActive{ background: rgba(255,255,255,.90); border-color: rgba(15,23,42,.10); }

  .dot{ height: 9px; width: 9px; border-radius: 99px; background: rgba(15,23,42,.16);} 
  .dotActive{ background: #4f46e5; }
  .chatTitle{ flex:1; min-width:0; font-size: 13px; font-weight: 750; overflow:hidden; text-overflow: ellipsis; white-space: nowrap; }

  .moreBtn{
    border: 0;
    background: transparent;
    cursor: pointer;
    color: rgba(15,23,42,.55);
    font-size: 18px;
    line-height: 1;
    padding: 4px 6px;
    border-radius: 10px;
  }
  .moreBtn:hover{ background: rgba(15,23,42,.06); color: rgba(15,23,42,.75); }

  .historyCollapsed{ padding: 10px; color: var(--muted2); font-size: 12px; border: 1px dashed rgba(15,23,42,.10); border-radius: 14px; text-align:center; background: rgba(255,255,255,.35);} 

  .empty{ padding: 16px 10px; color: var(--muted); font-size: 13px; text-align:center; }

  .sbFooter{ display:flex; align-items:center; justify-content: space-between; padding-top: 4px; color: var(--muted2); font-size: 12px; }
  .user{ display:flex; align-items:center; gap: 8px; }
  .userDot{ height: 10px; width: 10px; border-radius: 99px; background: #22c55e; box-shadow: 0 0 0 6px rgba(34,197,94,.14);} 
  .ver{ opacity: .8; }

  .main{ flex:1; display:flex; flex-direction: column; }
  .topbar{
    height: 64px;
    display:flex;
    align-items:center;
    justify-content: space-between;
    padding: 0 16px;
  }
  .topLeft{ display:flex; align-items:center; gap: 12px; flex-wrap: wrap; }

  /* 模型选择：不需要外框，像链接一样 */
  .modelWrap{ position: relative; }
  .modelLink{
    border: 0;
    background: transparent;
    cursor: pointer;
    padding: 6px 8px;
    border-radius: 10px;
    display:flex;
    align-items: baseline;
    gap: 8px;
  }
  .modelLink:hover{ background: rgba(255,255,255,.55); }
  .modelLinkTitle{ font-size: 13px; color: rgba(15,23,42,.60); font-weight: 800; }
  .modelLinkName{ font-size: 14px; color: rgba(79,70,229,.95); font-weight: 900; }
  .caret{ opacity: .55; }

  .toggleRow{ display:flex; align-items:center; gap: 8px; }
  .toggleRow.right{ justify-content:flex-end; }

  .pill{
    height: 32px;
    padding: 0 12px;
    border-radius: 999px;
    border: 1px solid rgba(15,23,42,.08);
    background: rgba(255,255,255,.58);
    cursor:pointer;
    font-size: 13px;
    color: rgba(15,23,42,.84);
    transition: transform .12s ease, background .12s ease;
  }
  .pill:hover{ background: rgba(255,255,255,.82); transform: translateY(-1px); }
  .pillActive{ background: rgba(255,255,255,.92); box-shadow: 0 10px 30px rgba(2,6,23,.06); }

  .dropdown{ position:absolute; z-index: 50; margin-top: 10px; width: 360px; }
  .dropdownCard{
    border-radius: 22px;
    border: 1px solid rgba(15,23,42,.10);
    background: rgba(255,255,255,.86);
    backdrop-filter: blur(14px);
    box-shadow: var(--shadow);
    overflow: hidden;
  }
  .ddHeader{ padding: 14px 14px 12px; border-bottom: 1px solid rgba(15,23,42,.08); }
  .ddTitle{ font-size: 13px; font-weight: 900; }
  .ddSub{ font-size: 12px; color: var(--muted2); margin-top: 4px; }
  .ddBody{ padding: 8px; display:flex; flex-direction: column; gap: 8px; }
  .ddItem{
    border-radius: 18px;
    border: 1px solid rgba(15,23,42,.08);
    background: rgba(255,255,255,.65);
    padding: 10px;
    display:flex;
    align-items:flex-start;
    gap: 10px;
    cursor:pointer;
    transition: background .12s ease, transform .12s ease;
  }
  .ddItem:hover{ background: rgba(255,255,255,.85); transform: translateY(-1px); }
  .ddItemActive{ background: rgba(15,23,42,.05); border-color: rgba(15,23,42,.12); }
  .ddBadge{ height: 36px; width: 36px; border-radius: 16px; display:flex; align-items:center; justify-content:center; background: rgba(15,23,42,.06); }
  .ddBadgeActive{ background: linear-gradient(135deg, #4f46e5, #d946ef); color:white; }
  .ddText{ flex:1; }
  .ddName{ font-size: 13px; font-weight: 900; }
  .ddDesc{ font-size: 12px; color: var(--muted2); margin-top: 3px; }

  /* 主页按钮更大 */
  .homeBtn{
    height: 42px;
    width: 42px;
    border-radius: 16px;
    border: 1px solid rgba(15,23,42,.08);
    background: rgba(255,255,255,.62);
    cursor: pointer;
    font-size: 18px;
    box-shadow: 0 10px 30px rgba(2,6,23,.05);
    transition: transform .12s ease, background .12s ease;
  }
  .homeBtn:hover{ background: rgba(255,255,255,.82); transform: translateY(-1px); }

  .content{ flex:1; padding: 0 16px 16px; }
  .container{ height: 100%; max-width: 1100px; margin: 0 auto; display:flex; flex-direction: column; gap: 12px; }

  .welcomeHidden{ display:none; }

  .chatCard{
    flex: 1;
    border-radius: 26px;
    border: 1px solid var(--ring);
    background: rgba(255,255,255,.48);
    backdrop-filter: blur(14px);
    box-shadow: 0 18px 60px rgba(2,6,23,.06);
    overflow: hidden;
    display:flex;
    flex-direction: column;
  }
  .chatHeader{
    padding: 14px 14px;
    display:flex;
    align-items:center;
    justify-content: space-between;
    border-bottom: 1px solid rgba(15,23,42,.07);
    background: rgba(255,255,255,.45);
  }
  .chatHeaderLeft{ display:flex; align-items:center; gap: 12px; }
  .chatHeaderMark{ height: 40px; width: 40px; border-radius: 20px; background: linear-gradient(135deg, #0f172a, #334155); box-shadow: 0 12px 30px rgba(2,6,23,.12);} 
  .chatHeaderTitle{ font-size: 13px; font-weight: 900; }
  .chatHeaderSub{ font-size: 12px; color: var(--muted2); margin-top: 3px; }

  .chatBody{ flex: 1; overflow:auto; padding: 16px; display:flex; flex-direction: column; gap: 14px; }

  .row{ display:flex; gap: 10px; align-items:flex-end; animation: rise .18s ease both; }
  @keyframes rise { from{ opacity:0; transform: translateY(8px);} to{ opacity:1; transform: translateY(0);} }
  .rowAI{ justify-content: flex-start; }
  .rowUser{ justify-content: flex-end; }

  .avatar{ height: 38px; width: 38px; border-radius: 18px; border: 1px solid rgba(15,23,42,.08); background: rgba(255,255,255,.66); display:flex; align-items:center; justify-content:center; box-shadow: 0 10px 26px rgba(2,6,23,.05); }
  .avatarInner{ height: 30px; width: 30px; border-radius: 14px; display:flex; align-items:center; justify-content:center; color:white; font-size: 12px; font-weight: 900; }
  .avatarInnerUser{ background: linear-gradient(135deg, #0f172a, #334155); }
  .avatarInnerAI{ background: linear-gradient(135deg, #4f46e5, #d946ef); }

  .bubbleWrap{ max-width: 78%; }
  .bubbleWrapUser{ text-align: right; }

  .bubble{
    border-radius: 18px;
    border: 1px solid rgba(15,23,42,.08);
    padding: 12px 14px;
    font-size: 13px;
    line-height: 1.55;
    box-shadow: 0 12px 30px rgba(2,6,23,.05);
    white-space: pre-wrap;
  }
  .bubbleAI{ background: rgba(255,255,255,.72); }
  .bubbleUser{ background: linear-gradient(135deg, #0f172a, #111827); color: white; border-color: rgba(2,6,23,.20);} 

  .meta{ font-size: 12px; color: var(--muted2); margin-top: 6px; }
  .metaUser{ text-align: right; }

  .dotPulse{ display:inline-block; height: 8px; width: 8px; border-radius: 99px; background: rgba(15,23,42,.40); margin-right: 8px; animation: pulse 1s ease-in-out infinite; }
  @keyframes pulse { 0%{ transform: scale(1); opacity:.45;} 50%{ transform: scale(1.35); opacity:.85;} 100%{ transform: scale(1); opacity:.45;} }

  .chatInputWrap{ padding: 14px; border-top: 1px solid rgba(15,23,42,.07); background: rgba(255,255,255,.42); }

  .chips{ display:flex; flex-wrap: wrap; gap: 10px; margin-bottom: 10px; }
  .chip{
    border-radius: 999px;
    border: 1px solid rgba(15,23,42,.08);
    background: rgba(255,255,255,.68);
    padding: 10px 14px;
    cursor:pointer;
    font-size: 13px;
    transition: transform .12s ease, background .12s ease, border-color .12s ease;
  }
  .chip:hover{ background: rgba(255,255,255,.90); transform: translateY(-1px); border-color: rgba(79,70,229,.25);} 

  .chatInput{
    border-radius: 22px;
    border: 1px solid rgba(15,23,42,.10);
    background: rgba(255,255,255,.78);
    box-shadow: 0 14px 40px rgba(2,6,23,.06);
    padding: 10px;
    display:flex;
    gap: 10px;
    align-items:flex-end;
  }
  .chatInput textarea{
    flex: 1;
    border: 0;
    outline: none;
    resize: none;
    background: transparent;
    font-size: 14px;
    line-height: 1.5;
    padding: 6px 8px;
    min-height: 26px;
  }

  .sendBtn{
    height: 40px;
    padding: 0 14px;
    border-radius: 16px;
    border: 1px solid rgba(2,6,23,.12);
    background: linear-gradient(135deg, #0f172a, #111827);
    color: white;
    font-weight: 900;
    cursor: pointer;
    transition: transform .12s ease, filter .12s ease;
  }
  .sendBtn:hover{ transform: translateY(-1px); filter: brightness(1.05); }
  .sendBtnDisabled{ background: rgba(15,23,42,.08); color: rgba(15,23,42,.35); border-color: rgba(15,23,42,.08); cursor:not-allowed; }
  .sendBtnDisabled:hover{ transform:none; filter:none; }

  /* 输入框下方工具条 */
  .inputFooter{ margin-top: 10px; display:flex; align-items:flex-start; justify-content: space-between; gap: 10px; }
  .toolRow{ display:flex; flex-wrap: wrap; gap: 8px; }
  .rightFoot{ display:flex; align-items:center; gap: 10px; white-space: nowrap; }
  .hint{ font-size: 12px; color: var(--muted2); }

  .link{ border:0; background: transparent; color: rgba(79,70,229,.95); font-weight: 900; cursor:pointer; padding: 4px 6px; border-radius: 10px; }
  .link:hover{ background: rgba(79,70,229,.08); }

  /* 右键菜单 */
  .ctx{
    position: fixed;
    z-index: 100;
    min-width: 160px;
    border-radius: 14px;
    border: 1px solid rgba(15,23,42,.10);
    background: rgba(255,255,255,.92);
    backdrop-filter: blur(12px);
    box-shadow: var(--shadow);
    overflow: hidden;
  }
  .ctx button{
    width: 100%;
    padding: 10px 12px;
    border: 0;
    background: transparent;
    text-align: left;
    cursor: pointer;
    font-size: 13px;
    font-weight: 800;
    color: rgba(15,23,42,.88);
  }
  .ctx button:hover{ background: rgba(15,23,42,.06); }
  .ctx .danger{ color: #ef4444; }

  @media (max-width: 920px){
    .toggleRow{ display:none; }
    .dropdown{ width: 320px; }
    .sidebar{ width: 280px; }
  }
`;
