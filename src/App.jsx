import { useEffect, useRef, useState } from 'react'
import heroImage from './assets/snowbook1.png'
import readImage from './assets/snowbook4.png'
import marketImage from './assets/snowbook3.png'
import ideaImage from './assets/snowbook2.png'
import PublishingPlan from './PublishingPlan.jsx'
import SimilarBookSearch from './SimilarBookSearch.jsx'
import MarketReport from './MarketReport.jsx'
import { useAnalysisSearch } from './useAnalysisSearch.js'
import './App.css'

const publishingPlanPath = '/publishing-plan'
const searchPath = '/similar-books'
const reportPath = '/market-report'

function currentPath() {
  return window.location.pathname.replace(/\/$/, '') || '/'
}

const steps = [
  { image: readImage, title: '출판 기획안 작성', description: '책의 기본 정보와 기획안 또는 원고를 입력합니다.' },
  { image: heroImage, title: '유사 도서 탐색', description: '내 책과 유사한 도서를 찾고 분석 대상을 선택합니다.' },
  { image: marketImage, title: '비교 도서 분석', description: '선택한 도서의 출간연도, 대출량, 정가를 살펴봅니다.' },
  { image: ideaImage, title: '출간 검토 보고서', description: '경쟁 도서의 근거 문구와 기획 수정 제안을 확인합니다.' },
]

const menuGroups = [
  { title: '시작하기', items: [['01', '출판 기획안 작성']] },
  { title: '도서 탐색', items: [['⌕', '유사 도서 탐색'], ['▤', '경쟁 도서 비교']] },
  { title: '시장 분석', items: [['▥', '출판 시장 분석'], ['▦', '출판사 분석']] },
  { title: '출판 전략', items: [['▧', '출판 비용 시뮬레이션'], ['▤', '출간 검토 보고서']] },
]

const reportFeatures = ['출판 시장 분석', '경쟁 도서 비교', '출간 검토 보고서']

function App() {
  const [path, setPath] = useState(currentPath)
  const [initialSample] = useState(() => new URLSearchParams(window.location.search).get('sample') === '1')
  const [search, startSearch, confirmSelection, retryStatus] = useAnalysisSearch()
  const isPublishingPlan = path === publishingPlanPath
  const isSearch = path === searchPath
  const isReport = path === reportPath
  const comparisonPath = search?.reportRequested ? reportPath : search ? searchPath : publishingPlanPath
  const isWorkspace = isPublishingPlan || isSearch || isReport
  const [menuOpen, setMenuOpen] = useState(isWorkspace)
  const [selectedFeature, setSelectedFeature] = useState('')
  const notice = useRef(null)

  useEffect(() => {
    function syncPath() {
      setPath(currentPath())
    }

    window.addEventListener('popstate', syncPath)
    return () => window.removeEventListener('popstate', syncPath)
  }, [])

  function navigate(nextPath) {
    if (nextPath === path) return
    window.history.pushState(null, '', nextPath)
    setPath(nextPath)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  function openWorkspaceLink(event, destination) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    navigate(destination)
  }

  function submitSearch(project, receipt) {
    startSearch(project, receipt)
    navigate(searchPath)
  }

  async function submitMarket(isbns) {
    await confirmSelection(isbns)
    navigate(reportPath)
  }

  function showNotice(title) {
    setSelectedFeature(title)
    notice.current.showModal()
  }

  return (
    <>
      <aside className={menuOpen ? 'sidebar sidebar-open' : 'sidebar'} aria-label="바로가기">
        <div className="sidebar-header">
          <a className="logo" href={isWorkspace ? '/' : '#home'} aria-label="스노우북 홈" onClick={() => setMenuOpen(false)}>
            ❄{menuOpen && <span> snowbook</span>}
          </a>
          <button
            className="menu-button"
            type="button"
            aria-label={menuOpen ? '메뉴 닫기' : '메뉴 열기'}
            aria-expanded={menuOpen}
            aria-controls="workspace-menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            ☰
          </button>
        </div>
        <div id="workspace-menu" className="sidebar-content" hidden={!menuOpen}>
          <div className="sidebar-promo">
            <img src={heroImage} alt="" />
            <div>
              <strong>작가님의 첫 출간,<br />함께 준비해요.</strong>
              <br />
              <small>스노우북 분석 도우미</small>
            </div>
          </div>
          <nav aria-label="출판 작업 메뉴">
            {menuGroups.map(({ title, items }) => (
              <div className="menu-group" key={title}>
                <h2>{title}</h2>
                {items.map(([icon, label]) => label === '출판 기획안 작성' ? (
                  <a key={label} href={publishingPlanPath} aria-current={isPublishingPlan ? 'page' : undefined}
                    onClick={isWorkspace ? (event) => openWorkspaceLink(event, publishingPlanPath) : undefined}>
                    <span aria-hidden="true">{icon}</span>{label}
                  </a>
                ) : label === '유사 도서 탐색' ? (
                  <a key={label} href={search ? searchPath : publishingPlanPath}
                    aria-current={isSearch ? 'page' : undefined}
                    onClick={isWorkspace ? (event) => openWorkspaceLink(event, search ? searchPath : publishingPlanPath) : undefined}>
                    <span aria-hidden="true">{icon}</span>{label}
                  </a>
                  ) : reportFeatures.includes(label) ? (
                    <a key={label} href={comparisonPath} onClick={(event) => openWorkspaceLink(event, comparisonPath)}
                      aria-current={isReport && label === '출간 검토 보고서' ? 'page' : undefined}>
                      <span aria-hidden="true">{icon}</span>{label}
                    </a>
                  ) : (
                  <button key={label} type="button" onClick={() => showNotice(label)}>
                    <span aria-hidden="true">{icon}</span>{label}<small>준비 중</small>
                  </button>
                ))}
              </div>
            ))}
          </nav>
        </div>
      </aside>

      {isWorkspace ? (
        <>
          <div hidden={!isPublishingPlan}>
            <PublishingPlan initialSample={initialSample} onSearch={submitSearch} />
          </div>
          {search && (
            <div hidden={!isSearch}>
              <SimilarBookSearch key={search.receipt.analysis_id} search={search}
                onEdit={(event) => openWorkspaceLink(event, publishingPlanPath)}
                onAnalyze={submitMarket} onViewReport={() => navigate(reportPath)} onRetry={retryStatus} />
            </div>
          )}
          {isReport && <MarketReport search={search} onBack={(event) => openWorkspaceLink(event, searchPath)}
            onEdit={(event) => openWorkspaceLink(event, publishingPlanPath)} onRetry={retryStatus} />}
          {isSearch && !search && (
            <main className="main publishing-plan">
              <div className="plan-content">
                <h1>유사 도서 탐색</h1>
                <p>유사 도서를 찾으려면 먼저 출판 기획안을 작성해주세요.</p>
                <a className="search-link" href={publishingPlanPath} onClick={(event) => openWorkspaceLink(event, publishingPlanPath)}>
                  기획안 작성 <span aria-hidden="true">→</span>
                </a>
              </div>
            </main>
          )}
        </>
      ) : (
        <main className="main" id="home">
          <header className="topbar">
            <nav aria-label="주 메뉴">
              <a href="#about">서비스 소개</a>
            </nav>
          </header>

          <section className="hero" aria-labelledby="hero-title">
            <p className="hero-eyebrow">출판을 준비하는 가장 똑똑한 방법</p>
            <h1 id="hero-title">책을 내기 전에,<br />시장을 먼저 읽다.</h1>

            <ul className="ticker" aria-label="스노우북 주요 기능">
              <li>유사 도서 탐색 · 내 책과 닮은 책은?</li>
              <li>출판 시장 분석 · 지금 시장은 어떤가요?</li>
              <li>출판 전략 · 나만의 책을 준비해요</li>
            </ul>

            <img className="hero-mascot" src={heroImage} alt="스노우북 눈사람" />
            <a className="hero-action" href={publishingPlanPath}>
              내 책 분석 시작하기 <span aria-hidden="true">→</span>
            </a>
            <p className="hero-description">
              실제 도서 데이터로 경쟁 도서 탐색부터 출판 시장 분석까지, 스노우북에서 한 번에!
            </p>
            <a className="sample-action" href={`${publishingPlanPath}?sample=1`}>
              샘플 기획안 체험하기 <span aria-hidden="true">↓</span>
            </a>
          </section>

          <section className="home-section about" id="about" aria-labelledby="about-title">
            <div className="about-copy">
              <small className="section-tag">ABOUT SNOWBOOK</small>
              <h2 id="about-title">당신의 첫 출간을,<br />데이터와 함께.</h2>
              <p>
                책을 출간하고 싶지만 시장에 어떤 책이 있는지, 어떤 독자가 관심을 갖는지 막막할 때.
                스노우북은 기획안과 원고를 바탕으로 유사 도서를 찾고 실제 도서 데이터를 분석해
                출판 방향을 설계하도록 돕습니다.
              </p>
              <dl className="source-note">
                <dt>DATA SOURCES</dt>
                <dd>도서관 정보나루 · 국립중앙도서관</dd>
              </dl>
            </div>
            <img src={readImage} alt="책을 읽는 스노우북" loading="lazy" />
          </section>

          <section className="home-section process" aria-labelledby="process-title">
            <small className="section-tag">HOW IT WORKS</small>
            <h2 id="process-title">스노우북은 이렇게 분석해요.</h2>
            <p>기획안 작성부터 출판 전략까지, 네 단계로 진행됩니다.</p>
            <ol className="steps">
              {steps.map(({ image, title, description }, index) => (
                <li className="step" key={title}>
                  <span className="step-number">STEP {String(index + 1).padStart(2, '0')}</span>
                  <img src={image} alt="" loading="lazy" width="110" height="110" />
                  <h3>{title}</h3>
                  <p>{description}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className="home-end" aria-labelledby="home-end-title">
            <h2 id="home-end-title">내 책의 가능성을 확인해 보세요.</h2>
            <p>첫 번째 단계는 출판 기획안 작성입니다.</p>
            <a className="home-end-action" href={publishingPlanPath}>
              내 책 분석 시작하기 <span aria-hidden="true">→</span>
            </a>
          </section>
        </main>
      )}

      <dialog ref={notice} aria-labelledby="notice-title" aria-describedby="notice-description">
        <h2 id="notice-title">{selectedFeature}</h2>
        <p id="notice-description">이 기능은 준비 중입니다.</p>
        <form method="dialog">
          <button>닫기</button>
        </form>
      </dialog>
    </>
  )
}

export default App
