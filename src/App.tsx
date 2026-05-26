import { useState } from 'react'
import './App.css'

// ── Markdown renderer ──────────────────────────────────────────────────────

type Inline = string | { bold: string } | { italic: string }

function parseInline(text: string): Inline[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g)
  return parts.map((p) => {
    if (p.startsWith('**') && p.endsWith('**')) return { bold: p.slice(2, -2) }
    if (p.startsWith('*') && p.endsWith('*')) return { italic: p.slice(1, -1) }
    return p
  })
}

function Inline({ parts }: { parts: Inline[] }) {
  return (
    <>
      {parts.map((p, i) => {
        if (typeof p === 'string') return <span key={i}>{p}</span>
        if ('bold' in p) return <strong key={i}>{p.bold}</strong>
        return <em key={i}>{(p as { italic: string }).italic}</em>
      })}
    </>
  )
}

type Block =
  | { type: 'h1' | 'h2' | 'h3'; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'hr' }
  | { type: 'p'; text: string }
  | { type: 'blank' }

function parseBlocks(text: string): Block[] {
  const lines = text.split('\n')
  const blocks: Block[] = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    if (/^#{1} /.test(line)) { blocks.push({ type: 'h1', text: line.replace(/^# /, '') }); i++; continue }
    if (/^#{2} /.test(line)) { blocks.push({ type: 'h2', text: line.replace(/^## /, '') }); i++; continue }
    if (/^#{3} /.test(line)) { blocks.push({ type: 'h3', text: line.replace(/^### /, '') }); i++; continue }
    if (/^(-{3,}|\*{3,})$/.test(line.trim())) { blocks.push({ type: 'hr' }); i++; continue }
    if (/^[-*] /.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^[-*] /.test(lines[i])) { items.push(lines[i].replace(/^[-*] /, '')); i++ }
      blocks.push({ type: 'ul', items }); continue
    }
    if (/^\d+\. /.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\d+\. /.test(lines[i])) { items.push(lines[i].replace(/^\d+\. /, '')); i++ }
      blocks.push({ type: 'ol', items }); continue
    }
    if (line.trim() === '') { blocks.push({ type: 'blank' }); i++; continue }
    blocks.push({ type: 'p', text: line })
    i++
  }
  return blocks
}

const SECTION_ICONS: Record<number, string> = {
  1: '🏛️', 2: '📅', 3: '💡', 4: '🗣️', 5: '📱', 6: '⚠️',
}

function MarkdownView({ text, streaming }: { text: string; streaming: boolean }) {
  const blocks = parseBlocks(text)
  let h2Count = 0

  return (
    <div className="md">
      {blocks.map((block, i) => {
        if (block.type === 'blank') return null
        if (block.type === 'hr') return <hr key={i} className="md-hr" />
        if (block.type === 'h1') return <h1 key={i} className="md-h1"><Inline parts={parseInline(block.text)} /></h1>
        if (block.type === 'h2') {
          h2Count++
          const icon = SECTION_ICONS[h2Count] ?? '✦'
          return (
            <div key={i} className="md-h2-wrap">
              <span className="md-h2-icon">{icon}</span>
              <h2 className="md-h2"><Inline parts={parseInline(block.text)} /></h2>
            </div>
          )
        }
        if (block.type === 'h3') return <h3 key={i} className="md-h3"><Inline parts={parseInline(block.text)} /></h3>
        if (block.type === 'ul') return (
          <ul key={i} className="md-ul">
            {block.items.map((item, j) => (
              <li key={j} className="md-li"><span className="md-bullet" /><span><Inline parts={parseInline(item)} /></span></li>
            ))}
          </ul>
        )
        if (block.type === 'ol') return (
          <ol key={i} className="md-ol">
            {block.items.map((item, j) => (
              <li key={j} className="md-oli">
                <span className="md-num">{j + 1}</span>
                <span><Inline parts={parseInline(item)} /></span>
              </li>
            ))}
          </ol>
        )
        if (block.type === 'p') {
          const isLast = i === blocks.length - 1
          return (
            <p key={i} className="md-p">
              <Inline parts={parseInline(block.text)} />
              {isLast && streaming && <span className="cursor-blink">▊</span>}
            </p>
          )
        }
        return null
      })}
      {streaming && blocks[blocks.length - 1]?.type !== 'p' && (
        <span className="cursor-blink">▊</span>
      )}
    </div>
  )
}

const GROQ_API_KEY = import.meta.env.VITE_GROQ_API_KEY as string

const sections = [
  {
    id: 1,
    title: 'Tu negocio',
    icon: '💼',
    questions: [
      { id: 1, label: '¿Cuál es el nombre de tu negocio o marca?', placeholder: 'Ej. Café Luna, Studio Fit, etc.' },
      { id: 2, label: '¿A qué se dedica tu negocio?', placeholder: 'Describe brevemente qué vendes o qué servicio ofreces', multiline: true },
      { id: 3, label: '¿Cuánto tiempo llevas operando?', placeholder: 'Ej. 6 meses, 2 años, etc.' },
      { id: 4, label: '¿En qué ciudad o zona geográfica operas?', placeholder: 'Ej. Ciudad de México, Monterrey, etc.' },
      { id: 5, label: '¿Cómo ofreces tus productos o servicios?', type: 'radio', options: ['Local físico', 'En línea', 'Ambos'] },
    ],
  },
  {
    id: 2,
    title: 'Tu cliente ideal',
    icon: '👤',
    questions: [
      { id: 6, label: '¿Quién es tu cliente típico?', placeholder: 'Edad, género, ocupación, estilo de vida', multiline: true },
      { id: 7, label: '¿Qué problema le resuelves a tu cliente?', placeholder: 'Describe el dolor o necesidad que atiendes', multiline: true },
      { id: 8, label: '¿Qué es lo que más valoran tus clientes de ti?', placeholder: 'Tu propuesta de valor única', multiline: true },
    ],
  },
  {
    id: 3,
    title: 'Redes sociales actuales',
    icon: '📊',
    questions: [
      { id: 9, label: '¿En qué redes sociales tienes presencia actualmente?', placeholder: 'Ej. Instagram, Facebook, TikTok, etc.' },
      { id: 10, label: '¿Con qué frecuencia publicas actualmente?', placeholder: 'Ej. Diario, 3 veces por semana, casi nunca, etc.' },
      { id: 11, label: '¿Qué tipo de contenido has publicado hasta ahora?', placeholder: 'Fotos, videos, stories, reels, texto, etc.' },
      { id: 12, label: '¿Cuál ha sido tu publicación con más interacción? ¿De qué era?', placeholder: 'Describe brevemente esa publicación', multiline: true },
    ],
  },
  {
    id: 4,
    title: 'Objetivos',
    icon: '🎯',
    questions: [
      { id: 13, label: '¿Qué quieres lograr con tus redes sociales?', placeholder: 'Más seguidores, más ventas, más reconocimiento, etc.', multiline: true },
      { id: 14, label: '¿Cuánto tiempo puedes dedicar a crear contenido por semana?', placeholder: 'Ej. 2 horas, media hora al día, fines de semana, etc.' },
      { id: 15, label: '¿Cuentas con presupuesto para publicidad pagada?', type: 'radio', options: ['Sí, tengo presupuesto', 'No por ahora', 'Tal vez en el futuro'] },
    ],
  },
  {
    id: 5,
    title: 'Competencia y diferenciación',
    icon: '🔍',
    questions: [
      { id: 16, label: '¿Quiénes son tus principales competidores?', placeholder: 'Nombres o tipos de negocios similares al tuyo', multiline: true },
      { id: 17, label: '¿Qué te hace diferente de ellos?', placeholder: 'Tu ventaja competitiva o diferenciador clave', multiline: true },
      { id: 18, label: '¿Hay algo que NO quieres que se asocie con tu marca?', placeholder: 'Conceptos, estilos, ideas que quieres evitar', multiline: true },
    ],
  },
]

function buildPrompt(answers: Record<number, string>): string {
  const get = (id: number) => answers[id] || '[sin respuesta]'
  return `Eres un estratega de contenido digital especializado en pequeños negocios y emprendedores. Con base en la siguiente información de un negocio, crea una estrategia de contenido para redes sociales detallada y personalizada.

Información del negocio:

• Nombre: ${get(1)}
• Giro: ${get(2)}
• Tiempo operando: ${get(3)}
• Ubicación: ${get(4)}
• Modalidad: ${get(5)}
• Cliente ideal: ${get(6)}
• Problema que resuelve: ${get(7)}
• Propuesta de valor: ${get(8)}
• Redes actuales: ${get(9)}
• Frecuencia actual: ${get(10)}
• Contenido publicado: ${get(11)}
• Mejor publicación: ${get(12)}
• Objetivo principal: ${get(13)}
• Tiempo disponible: ${get(14)}
• Presupuesto para ads: ${get(15)}
• Competidores: ${get(16)}
• Diferenciador: ${get(17)}
• Lo que NO quiere: ${get(18)}

Con esta información genera:

1. Los 3 pilares de contenido para esta marca
2. Un calendario de contenido para 2 semanas (con tema, formato y red social sugerida para cada publicación)
3. 5 ideas de contenido listas para producir esta semana
4. El tono y voz de comunicación recomendado
5. Una recomendación sobre en qué red social enfocarse primero y por qué
6. Un consejo específico sobre qué evitar según su situación`
}

async function streamGroq(prompt: string, onChunk: (text: string) => void): Promise<void> {
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role: 'user', content: prompt }],
      stream: true,
      max_tokens: 4096,
    }),
  })

  if (!res.ok) {
    const err = await res.text()
    throw new Error(`Groq API ${res.status}: ${err}`)
  }

  const reader = res.body!.getReader()
  const decoder = new TextDecoder()

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    const raw = decoder.decode(value, { stream: true })
    for (const line of raw.split('\n')) {
      const trimmed = line.trim()
      if (!trimmed.startsWith('data: ')) continue
      const data = trimmed.slice(6)
      if (data === '[DONE]') return
      try {
        const parsed = JSON.parse(data)
        const content = parsed.choices?.[0]?.delta?.content
        if (content) onChunk(content)
      } catch { /* ignore malformed chunks */ }
    }
  }
}

type Question = {
  id: number
  label: string
  placeholder?: string
  multiline?: boolean
  type?: string
  options?: string[]
}

function QuestionField({ question, value, onChange }: { question: Question; value: string; onChange: (val: string) => void }) {
  if (question.type === 'radio' && question.options) {
    return (
      <div className="radio-group">
        {question.options.map((opt) => (
          <label key={opt} className={`radio-option ${value === opt ? 'selected' : ''}`}>
            <input type="radio" name={`q${question.id}`} value={opt} checked={value === opt} onChange={() => onChange(opt)} />
            <span>{opt}</span>
          </label>
        ))}
      </div>
    )
  }
  if (question.multiline) {
    return <textarea value={value} onChange={(e) => onChange(e.target.value)} placeholder={question.placeholder} rows={3} />
  }
  return <input type="text" value={value} onChange={(e) => onChange(e.target.value)} placeholder={question.placeholder} />
}

export default function App() {
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const [prompt, setPrompt] = useState('')
  const [showPrompt, setShowPrompt] = useState(false)
  const [aiResponse, setAiResponse] = useState('')
  const [isStreaming, setIsStreaming] = useState(false)
  const [aiError, setAiError] = useState('')
  const [copied, setCopied] = useState(false)
  const [copiedAi, setCopiedAi] = useState(false)
  const [activeSection, setActiveSection] = useState(0)

  const totalQuestions = 18
  const answered = Object.values(answers).filter((v) => v.trim() !== '').length
  const progress = Math.round((answered / totalQuestions) * 100)

  function handleAnswer(id: number, value: string) {
    setAnswers((prev) => ({ ...prev, [id]: value }))
  }

  function handleShowPrompt() {
    const p = buildPrompt(answers)
    setPrompt(p)
    setShowPrompt(true)
    setAiResponse('')
    setAiError('')
    setTimeout(() => document.getElementById('result')?.scrollIntoView({ behavior: 'smooth' }), 100)
  }

  async function handleGenerateWithAI() {
    const p = buildPrompt(answers)
    setPrompt(p)
    setShowPrompt(false)
    setAiResponse('')
    setAiError('')
    setIsStreaming(true)

    setTimeout(() => document.getElementById('ai-result')?.scrollIntoView({ behavior: 'smooth' }), 100)

    try {
      await streamGroq(p, (chunk) => {
        setAiResponse((prev) => prev + chunk)
      })
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Error desconocido')
    } finally {
      setIsStreaming(false)
    }
  }

  function handleCopy(text: string, setFn: (v: boolean) => void) {
    navigator.clipboard.writeText(text).then(() => {
      setFn(true)
      setTimeout(() => setFn(false), 2000)
    })
  }

  function handleReset() {
    setAnswers({})
    setPrompt('')
    setShowPrompt(false)
    setAiResponse('')
    setAiError('')
    setActiveSection(0)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="app">
      <header className="header">
        <div className="header-inner">
          <div className="header-badge">Generador de Estrategia</div>
          <h1 className="header-title">Crea tu estrategia de contenido en minutos</h1>
          <p className="header-subtitle">
            Responde 18 preguntas rápidas y obtén tu estrategia completa generada con IA
          </p>
          <div className="progress-bar-container">
            <div className="progress-info">
              <span>{answered} de {totalQuestions} preguntas respondidas</span>
              <span className="progress-pct">{progress}%</span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${Math.max(progress, 2)}%` }} />
            </div>
          </div>
        </div>
      </header>

      <nav className="section-nav">
        {sections.map((s, i) => (
          <button
            key={s.id}
            className={`nav-item ${activeSection === i ? 'active' : ''}`}
            onClick={() => {
              setActiveSection(i)
              document.getElementById(`section-${s.id}`)?.scrollIntoView({ behavior: 'smooth' })
            }}
          >
            <span className="nav-icon">{s.icon}</span>
            <span className="nav-label">{s.title}</span>
          </button>
        ))}
      </nav>

      <main className="main">
        {sections.map((section, si) => (
          <section key={section.id} id={`section-${section.id}`} className="form-section">
            <div className="section-header">
              <div className="section-icon">{section.icon}</div>
              <div>
                <div className="section-number">Sección {section.id}</div>
                <h2 className="section-title">{section.title}</h2>
              </div>
            </div>
            <div className="questions-list">
              {section.questions.map((q, qi) => {
                const num = sections.slice(0, si).reduce((acc, s) => acc + s.questions.length, 0) + qi + 1
                return (
                  <div key={q.id} className={`question-card ${answers[q.id] ? 'answered' : ''}`}>
                    <label className="question-label">
                      <span className="question-number">{num}</span>
                      {q.label}
                    </label>
                    <QuestionField question={q} value={answers[q.id] || ''} onChange={(val) => handleAnswer(q.id, val)} />
                  </div>
                )
              })}
            </div>
          </section>
        ))}

        {/* Generate CTA */}
        <div className="generate-area">
          <div className="generate-card">
            <div className="generate-icon">✨</div>
            <h3>¿Listo para tu estrategia?</h3>
            <p>
              {answered < 18
                ? `Te faltan ${18 - answered} preguntas. Puedes generar igual, pero más respuestas = mejores resultados.`
                : '¡Perfecto! Todas las preguntas están respondidas.'}
            </p>
            <button
              className="btn-generate"
              onClick={handleGenerateWithAI}
              disabled={isStreaming}
            >
              {isStreaming ? (
                <>
                  <span className="spinner" />
                  Generando estrategia...
                </>
              ) : (
                <>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 2L2 7l10 5 10-5-10-5z" /><path d="M2 17l10 5 10-5" /><path d="M2 12l10 5 10-5" />
                  </svg>
                  Generar estrategia con IA
                </>
              )}
            </button>
            <div className="generate-divider">
              <span>o</span>
            </div>
            <button className="btn-see-prompt" onClick={handleShowPrompt}>
              Ver el prompt para copiar manualmente
            </button>
          </div>
        </div>

        {/* AI Response */}
        {(aiResponse || isStreaming || aiError) && (
          <div id="ai-result" className="ai-result-section">
            <div className="ai-result-header">
              <div className="ai-result-header-left">
                <div className="ai-badge">
                  <span className={`ai-dot ${isStreaming ? 'pulsing' : ''}`} />
                  {isStreaming ? 'Generando...' : 'Estrategia lista'}
                </div>
                <h2 className="result-title">Tu estrategia de contenido</h2>
                <p className="result-subtitle">Generada con Groq · Llama 3.3 70B</p>
              </div>
              {!isStreaming && aiResponse && (
                <div className="result-actions">
                  <button className={`btn-copy ${copiedAi ? 'copied' : ''}`} onClick={() => handleCopy(aiResponse, setCopiedAi)}>
                    {copiedAi ? (
                      <><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12" /></svg>¡Copiado!</>
                    ) : (
                      <><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>Copiar</>
                    )}
                  </button>
                  <button className="btn-reset" onClick={handleReset}>Nueva consulta</button>
                </div>
              )}
            </div>
            {aiError ? (
              <div className="ai-error">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
                {aiError}
              </div>
            ) : (
              <div className="ai-response-body">
                <MarkdownView text={aiResponse} streaming={isStreaming} />
              </div>
            )}
          </div>
        )}

        {/* Raw Prompt */}
        {showPrompt && prompt && (
          <div id="result" className="result-section">
            <div className="result-header">
              <div>
                <h2 className="result-title">Prompt generado</h2>
                <p className="result-subtitle">Copia este prompt y pégalo en ChatGPT, Claude u otra IA</p>
              </div>
              <div className="result-actions">
                <button className={`btn-copy ${copied ? 'copied' : ''}`} onClick={() => handleCopy(prompt, setCopied)}>
                  {copied ? (
                    <><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12" /></svg>¡Copiado!</>
                  ) : (
                    <><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2v1" /></svg>Copiar prompt</>
                  )}
                </button>
                <button className="btn-reset" onClick={handleReset}>Empezar de nuevo</button>
              </div>
            </div>
            <pre className="result-prompt">{prompt}</pre>
          </div>
        )}
      </main>

      <footer className="footer">
        <p>Generador de Estrategia de Contenido · Potenciado por Groq + Llama 3.3</p>
      </footer>
    </div>
  )
}
