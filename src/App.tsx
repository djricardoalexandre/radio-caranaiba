import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  ChevronRight,
  Clock3,
  Download,
  ExternalLink,
  Facebook,
  Headphones,
  Instagram,
  ListMusic,
  MapPin,
  Menu,
  MessageCircle,
  Mic2,
  Music2,
  Pause,
  Play,
  Radio,
  QrCode,
  RefreshCw,
  Send,
  Share2,
  Signal,
  Smartphone,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Youtube,
  Zap,
} from 'lucide-react';
import QRCode from 'qrcode';
import { supabase } from '@/lib/supabase';

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

type Song = {
  id: string;
  position: number;
  title: string;
  artist: string;
  genre: string;
  cover_url: string | null;
  votes: number;
  trend: 'up' | 'down' | 'same';
};

type NewsItem = {
  category: string;
  title: string;
  excerpt: string;
  time: string;
  tone: 'yellow' | 'red' | 'silver';
  link: string;
  imageUrl: string | null;
  publishedAt?: string;
};

type Program = {
  time: string;
  title: string;
  description: string;
  live?: boolean;
};

const streamUrl = 'https://usa13.fastcast4u.com/proxy/ricardo1975?mp=/1';
const officialSiteUrl = 'https://radiocaranaiba.netlify.app/';
const fatoRealUrl = 'https://fatoreal.com.br/';

const fallbackSongs: Song[] = [
  { id: 'demo-1', position: 1, title: 'Haverá Sinais', artist: 'Jorge & Mateus, Lauana Prado', genre: 'Sertanejo', cover_url: null, votes: 248, trend: 'up' },
  { id: 'demo-2', position: 2, title: 'Dois Tristes', artist: 'Simone Mendes', genre: 'Sertanejo', cover_url: null, votes: 219, trend: 'up' },
  { id: 'demo-3', position: 3, title: 'Descer Pra BC', artist: 'Breno & Matheus, DJ Ari SL', genre: 'Sertanejo universitário', cover_url: null, votes: 197, trend: 'same' },
  { id: 'demo-4', position: 4, title: 'Chitãozinho e Xororó', artist: 'Guilherme & Benuto', genre: 'Modão', cover_url: null, votes: 180, trend: 'down' },
  { id: 'demo-5', position: 5, title: 'Saudade da Minha Vida', artist: 'Gusttavo Lima', genre: 'Sertanejo', cover_url: null, votes: 162, trend: 'up' },
  { id: 'demo-6', position: 6, title: 'Tubarões', artist: 'Diego & Victor Hugo', genre: 'Sertanejo', cover_url: null, votes: 151, trend: 'same' },
  { id: 'demo-7', position: 7, title: 'P do Pecado', artist: 'Menos é Mais, Simone Mendes', genre: 'Pagode', cover_url: null, votes: 138, trend: 'up' },
  { id: 'demo-8', position: 8, title: 'A Noite', artist: 'Gustavo Mioto', genre: 'Pop sertanejo', cover_url: null, votes: 127, trend: 'down' },
  { id: 'demo-9', position: 9, title: 'Evidências', artist: 'Chitãozinho & Xororó', genre: 'Sertanejo raiz', cover_url: null, votes: 118, trend: 'same' },
  { id: 'demo-10', position: 10, title: 'Cheia de Manias', artist: 'Raça Negra', genre: 'Pagode', cover_url: null, votes: 103, trend: 'up' },
];

const newsItems: NewsItem[] = [
  { category: 'Regional', title: 'Acompanhe as principais notícias do Alto Paraopeba', excerpt: 'Informação local, cultura e serviço direto da nossa região.', time: 'Atualizando agora', tone: 'yellow', link: fatoRealUrl, imageUrl: null },
  { category: 'Lafaiete', title: 'Notícias de Conselheiro Lafaiete e cidades próximas', excerpt: 'Os destaques do dia com a credibilidade do Fato Real.', time: 'Atualizando agora', tone: 'red', link: fatoRealUrl, imageUrl: null },
  { category: 'Fato Real', title: 'Veja todas as notícias regionais', excerpt: 'Acesse a fonte original para ler cada matéria completa.', time: 'Fonte oficial', tone: 'silver', link: fatoRealUrl, imageUrl: null },
];

const programs: Program[] = [
  { time: '06:00', title: 'Acorda Caranaíba', description: 'Informação, música e energia para começar bem o dia.', live: true },
  { time: '10:00', title: 'Manhã Sertaneja', description: 'Os clássicos e as novidades que moram no coração.' },
  { time: '14:00', title: 'Tarde da Caranaíba', description: 'Companhia, pedidos e os maiores sucessos da programação.' },
  { time: '18:00', title: 'Conexão Caranaíba', description: 'Notícias da região, participação dos ouvintes e música.' },
];

const musicStyles = [
  { label: 'Sertanejo', detail: 'Do raiz ao universitário', color: 'gold' },
  { label: 'Pagode', detail: 'Alegria que contagia', color: 'red' },
  { label: 'Flashbacks', detail: 'Memórias que cantam', color: 'steel' },
  { label: 'MPB & Hits', detail: 'O melhor de cada geração', color: 'cream' },
];

function formatNewsDate(value: string, fallback: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(date);
}

function getVoterToken(): string {
  const storageKey = 'caranaiba-voter-token';
  const storedToken = window.localStorage.getItem(storageKey);
  if (storedToken) return storedToken;

  const newToken = `${crypto.randomUUID()}-${crypto.randomUUID()}`;
  window.localStorage.setItem(storageKey, newToken);
  return newToken;
}

function App() {
  const audioRef = useRef<HTMLAudioElement>(null);
  const reconnectTimer = useRef<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.72);
  const [connectionStatus, setConnectionStatus] = useState('Pronto para ouvir');
  const [isPlayerExpanded, setIsPlayerExpanded] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<'request' | 'contact' | null>(null);
  const [songs, setSongs] = useState<Song[]>(fallbackSongs);
  const [votedSongs, setVotedSongs] = useState<string[]>([]);
  const [rankingError, setRankingError] = useState('');
  const [voteMessage, setVoteMessage] = useState('');
  const [regionalNews, setRegionalNews] = useState<NewsItem[]>(newsItems);
  const [newsLoading, setNewsLoading] = useState(true);
  const [newsError, setNewsError] = useState('');
  const [newsUpdatedAt, setNewsUpdatedAt] = useState('');
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installGuideOpen, setInstallGuideOpen] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const qrCanvasRef = useRef<HTMLCanvasElement>(null);

  const topSongs = useMemo(() => songs.slice(0, 5), [songs]);

  useEffect(() => {
    const displayMode = window.matchMedia('(display-mode: standalone)');
    const standaloneNavigator = navigator as Navigator & { standalone?: boolean };
    const updateStandalone = () => setIsStandalone(displayMode.matches || standaloneNavigator.standalone === true);
    const handleInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };

    updateStandalone();
    setIsIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    window.addEventListener('beforeinstallprompt', handleInstallPrompt);
    displayMode.addEventListener('change', updateStandalone);
    if ('serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js').catch(() => undefined);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleInstallPrompt);
      displayMode.removeEventListener('change', updateStandalone);
    };
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    audio.volume = volume;
    const handlePlaying = () => {
      setIsPlaying(true);
      setConnectionStatus('No ar agora');
    };
    const handleWaiting = () => setConnectionStatus('Conectando ao sinal...');
    const handleError = () => {
      setIsPlaying(false);
      setConnectionStatus('Sinal instável. Tentando reconectar...');
      if (reconnectTimer.current) window.clearTimeout(reconnectTimer.current);
      reconnectTimer.current = window.setTimeout(() => {
        if (audioRef.current && isPlaying) {
          void audioRef.current.play().catch(() => setConnectionStatus('Toque para reconectar'));
        }
      }, 3500);
    };

    audio.addEventListener('playing', handlePlaying);
    audio.addEventListener('waiting', handleWaiting);
    audio.addEventListener('error', handleError);
    return () => {
      audio.removeEventListener('playing', handlePlaying);
      audio.removeEventListener('waiting', handleWaiting);
      audio.removeEventListener('error', handleError);
      if (reconnectTimer.current) window.clearTimeout(reconnectTimer.current);
    };
  }, [isPlaying, volume]);

  useEffect(() => {
    const audio = audioRef.current;
    if (audio) audio.volume = volume;
  }, [volume]);

  useEffect(() => {
    let isMounted = true;
    const loadSongs = async () => {
      const { data, error } = await supabase
        .from('top10_songs')
        .select('id, position, title, artist, genre, cover_url, votes, trend')
        .order('position', { ascending: true });

      if (!isMounted) return;
      if (error || !data?.length) {
        setRankingError('O ranking ao vivo está temporariamente indisponível.');
        return;
      }
      setSongs(data as Song[]);
    };

    void loadSongs();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    const loadRegionalNews = async () => {
      setNewsLoading(true);
      const { data, error } = await supabase.functions.invoke('fato-real-news');
      if (!isMounted) return;
      if (error || !data || !Array.isArray(data.items)) {
        setNewsError('As notícias regionais estão temporariamente indisponíveis.');
        setNewsLoading(false);
        return;
      }
      const items = data.items as NewsItem[];
      if (items.length > 0) setRegionalNews(items);
      setNewsUpdatedAt(typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString());
      setNewsError('');
      setNewsLoading(false);
    };

    void loadRegionalNews();
    const refreshTimer = window.setInterval(() => void loadRegionalNews(), 10 * 60 * 1000);
    return () => {
      isMounted = false;
      window.clearInterval(refreshTimer);
    };
  }, []);

  useEffect(() => {
    if (!qrCanvasRef.current) return;
    void QRCode.toCanvas(qrCanvasRef.current, officialSiteUrl, {
      width: 230,
      margin: 3,
      errorCorrectionLevel: 'H',
      color: { dark: '#08090a', light: '#ffffff' },
    });
  }, []);

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: 'Rádio Caranaíba',
      artist: 'A sua rádio, sempre com você!',
      album: 'Ao vivo',
    });
    navigator.mediaSession.setActionHandler('play', () => void playRadio());
    navigator.mediaSession.setActionHandler('pause', () => pauseRadio());
  });

  const playRadio = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    setConnectionStatus('Conectando ao sinal...');
    try {
      await audio.play();
      setIsPlaying(true);
      setConnectionStatus('No ar agora');
    } catch {
      setIsPlaying(false);
      setConnectionStatus('Toque novamente para ouvir');
    }
  };

  const pauseRadio = () => {
    audioRef.current?.pause();
    setIsPlaying(false);
    setConnectionStatus('Rádio pausada');
  };

  const handleVote = async (song: Song) => {
    if (song.id.startsWith('demo-') || votedSongs.includes(song.id)) {
      setVoteMessage('Você já votou nesta música.');
      return;
    }

    setVoteMessage('Registrando seu voto...');
    const { data, error } = await supabase.rpc('vote_top10', {
      p_song_id: song.id,
      p_voter_token: getVoterToken(),
    });

    if (error) {
      setVoteMessage('Não foi possível registrar agora. Tente novamente.');
      return;
    }

    if (data === true) {
      setSongs((currentSongs) => currentSongs.map((currentSong) => currentSong.id === song.id ? { ...currentSong, votes: currentSong.votes + 1 } : currentSong));
      setVotedSongs((currentVotes) => [...currentVotes, song.id]);
      setVoteMessage('Voto confirmado. Obrigado por participar.');
      return;
    }

    setVotedSongs((currentVotes) => [...currentVotes, song.id]);
    setVoteMessage('Você já votou nesta música.');
  };

  const installRadio = async () => {
    if (isStandalone) return;
    if (!installPrompt) {
      setInstallGuideOpen(true);
      return;
    }
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') setInstallPrompt(null);
  };

  const downloadQrCode = () => {
    const canvas = qrCanvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = 'radio-caranaiba-qrcode.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const shareQrCode = async () => {
    if (navigator.share) {
      await navigator.share({ title: 'Rádio Caranaíba', text: 'Acesse o site oficial da Rádio Caranaíba.', url: officialSiteUrl });
      return;
    }
    downloadQrCode();
  };

  const closeModal = () => setActiveModal(null);

  return (
    <div className="app-shell">
      <audio ref={audioRef} src={streamUrl} preload="none" />
      <header className="site-header">
        <a className="brand" href="#inicio" aria-label="Rádio Caranaíba - início">
          <span className="brand-mark"><Radio size={18} strokeWidth={2.5} /></span>
          <span><strong>Rádio</strong> Caranaíba</span>
        </a>
        <nav className={`site-nav ${isMobileMenuOpen ? 'is-open' : ''}`}>
          <a href="#inicio" onClick={() => setIsMobileMenuOpen(false)}>Início</a>
          <a href="#top10" onClick={() => setIsMobileMenuOpen(false)}>Top 10</a>
          <a href="#programacao" onClick={() => setIsMobileMenuOpen(false)}>Programação</a>
          <a href="#noticias" onClick={() => setIsMobileMenuOpen(false)}>Notícias</a>
          <a href="#sobre" onClick={() => setIsMobileMenuOpen(false)}>A rádio</a>
        </nav>
        <div className="header-actions">
          <button className="outline-button header-install" onClick={() => void installRadio()} disabled={isStandalone}>
            <Download size={15} /> {isStandalone ? 'Rádio instalada' : 'Instalar a rádio'}
          </button>
          <button className="outline-button header-listen" onClick={() => void playRadio()}>
            <Headphones size={16} /> Ouça agora
          </button>
          <button className="menu-button" onClick={() => setIsMobileMenuOpen((open) => !open)} aria-label="Abrir menu">
            {isMobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </header>

      <main>
        <section className="hero-section content-width" id="inicio">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-dot" /> A voz de Caranaíba no ar</div>
            <h1>A sua rádio,<br /><em>sempre com você.</em></h1>
            <p className="hero-description">Música, informação e alegria para acompanhar cada momento. Do coração de Minas para todos os lugares.</p>
            <div className="hero-actions">
              <button className="primary-button" onClick={() => void playRadio()}>
                {isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />} {isPlaying ? 'Pausar rádio' : 'Ouça agora'}
              </button>
              <button className="text-button" onClick={() => setActiveModal('request')}>
                <Music2 size={17} /> Peça sua música <ChevronRight size={16} />
              </button>
            </div>
            <div className="hero-note"><Signal size={15} /> Transmissão online 24 horas por dia</div>
          </div>
          <div className="hero-visual">
            <div className="sun-glow" />
            <div className="hero-ring hero-ring-one" />
            <div className="hero-ring hero-ring-two" />
            <div className="hero-equalizer" aria-hidden="true">
              {[16, 30, 46, 24, 58, 38, 72, 48, 28, 62, 40, 20].map((height, index) => <span key={index} style={{ height: `${height}%`, animationDelay: `${index * 0.09}s` }} />)}
            </div>
            <div className="hero-logo-card">
              <img src="/images/Logo_Neon_da_Radio_Caranaiba.webp" alt="Logo Rádio Caranaíba" />
            </div>
            <div className="hero-location"><MapPin size={14} /> Caranaíba, Minas Gerais</div>
          </div>
        </section>

        <section className="live-panel content-width" aria-label="Player da Rádio Caranaíba">
          <div className="live-panel-main">
            <button className={`live-play ${isPlaying ? 'is-playing' : ''}`} onClick={isPlaying ? pauseRadio : () => void playRadio()} aria-label={isPlaying ? 'Pausar rádio' : 'Ouvir rádio'}>
              {isPlaying ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" />}
            </button>
            <div className="live-copy">
              <div className="live-label"><span className="live-dot" /> AO VIVO <span className="live-divider" /> Rádio Caranaíba</div>
              <strong>{isPlaying ? 'A Caranaíba está no ar' : 'Ouça a programação da Caranaíba'}</strong>
              <span>{connectionStatus}</span>
            </div>
            <div className="live-wave" aria-hidden="true">{[18, 32, 44, 25, 50, 36, 60, 28, 46, 20, 38, 26].map((height, index) => <i className={isPlaying ? 'wave-active' : ''} key={index} style={{ height: `${height}px`, animationDelay: `${index * 0.08}s` }} />)}</div>
          </div>
          <div className="live-controls">
            {volume === 0 ? <VolumeX size={17} /> : <Volume2 size={17} />}
            <input aria-label="Volume" type="range" min="0" max="1" step="0.01" value={volume} onChange={(event) => setVolume(Number(event.target.value))} />
            <button className="expand-button" onClick={() => setIsPlayerExpanded((expanded) => !expanded)} aria-label="Expandir player">{isPlayerExpanded ? <X size={18} /> : <span>Detalhes</span>}</button>
          </div>
          {isPlayerExpanded && <div className="player-details"><span><Activity size={15} /> Sinal digital estável</span><span><Zap size={15} /> Qualidade adaptativa</span><span><Headphones size={15} /> Funciona em segundo plano</span></div>}
        </section>

        <section className="stats-strip content-width">
          <div><span className="stat-number">24<span>h</span></span><span className="stat-label">no ar para você</span></div>
          <div><span className="stat-number">10</span><span className="stat-label">músicas no ranking</span></div>
          <div><span className="stat-number">MG</span><span className="stat-label">de Minas para o mundo</span></div>
          <div><span className="stat-number">1</span><span className="stat-label">rádio no seu coração</span></div>
        </section>

        <section className="section-block content-width" id="top10">
          <div className="section-heading">
            <div><div className="eyebrow">O som que está em alta</div><h2>Top 10 <span>Caranaíba</span></h2></div>
            <div className="heading-side"><span>Vote na sua favorita</span><Trophy size={21} /></div>
          </div>
          <div className="top10-layout">
            <div className="ranking-list">
              {topSongs.map((song) => <div className="ranking-row" key={song.id}>
                <span className="ranking-number">{String(song.position).padStart(2, '0')}</span>
                <div className={`album-art album-art-${song.position % 4}`}>
                  {song.cover_url ? <img src={song.cover_url} alt="" /> : <Music2 size={22} />}
                </div>
                <div className="song-details"><strong>{song.title}</strong><span>{song.artist}</span></div>
                <span className={`trend trend-${song.trend}`}>{song.trend === 'up' ? <ArrowUpRight size={15} /> : song.trend === 'down' ? <ArrowDownRight size={15} /> : <span>—</span>}</span>
                <span className="vote-count">{song.votes}</span>
                <button className={`vote-button ${votedSongs.includes(song.id) ? 'voted' : ''}`} onClick={() => void handleVote(song)}>{votedSongs.includes(song.id) ? 'Votado' : 'Votar'}</button>
              </div>)}
            </div>
            <aside className="ranking-aside">
              <div className="aside-glow" />
              <div className="mini-label"><Sparkles size={14} /> Escolha da semana</div>
              <div className="featured-rank">01</div>
              <h3>{songs[0]?.title}</h3>
              <p>{songs[0]?.artist}</p>
              <div className="featured-progress"><span style={{ width: `${Math.min((songs[0]?.votes ?? 0) / 3, 100)}%` }} /></div>
              <span className="featured-votes">{songs[0]?.votes} votos da audiência</span>
              <button className="aside-button" onClick={() => songs[0] && void handleVote(songs[0])}>{votedSongs.includes(songs[0]?.id ?? '') ? 'Voto confirmado' : 'Votar nesta música'} <ChevronRight size={16} /></button>
            </aside>
          </div>
          {rankingError && <p className="inline-status">{rankingError}</p>}
          {voteMessage && <p className="vote-message">{voteMessage}</p>}
        </section>

        <section className="news-section section-block" id="noticias">
          <div className="content-width">
            <div className="section-heading"><div><div className="eyebrow">Informação que aproxima</div><h2>Giro regional <span>da nossa região</span></h2></div><a className="text-button" href={fatoRealUrl} target="_blank" rel="noreferrer">Ver todas as notícias <ExternalLink size={15} /></a></div>
            <div className="regional-news-intro"><div><span className="regional-news-badge"><Radio size={13} /> Fato Real</span><strong>As notícias da nossa região</strong></div><span className="regional-news-status">{newsLoading ? 'Atualizando...' : newsUpdatedAt ? `Atualizado ${formatNewsDate(newsUpdatedAt, 'agora')}` : 'Fonte oficial regional'} <RefreshCw size={13} className={newsLoading ? 'spin' : ''} /></span></div>
            <div className="news-grid">{regionalNews.slice(0, 6).map((news, index) => <article className={`news-card news-${news.tone ?? (index % 3 === 0 ? 'yellow' : index % 3 === 1 ? 'red' : 'silver')}`} key={`${news.link}-${news.title}`}>
              <a className="news-image" href={news.link} target="_blank" rel="noreferrer" aria-label={`Ler: ${news.title}`}>
                {news.imageUrl ? <img src={news.imageUrl} alt="" /> : <span><Radio size={25} /></span>}
              </a>
              <div className="news-meta"><span>{news.category}</span><time>{news.publishedAt ? formatNewsDate(news.publishedAt, news.time) : news.time}</time></div>
              <h3>{news.title}</h3><p>{news.excerpt}</p><a className="news-link" href={news.link} target="_blank" rel="noreferrer">Ler no Fato Real <ExternalLink size={14} /></a>
            </article>)}</div>
            {newsError && <p className="inline-status">{newsError} Exibindo os destaques disponíveis.</p>}
          </div>
        </section>

        <section className="section-block content-width" id="programacao">
          <div className="section-heading"><div><div className="eyebrow">A companhia certa para cada hora</div><h2>Nossa <span>programação</span></h2></div><div className="date-chip"><CalendarDays size={15} /> Segunda a sexta</div></div>
          <div className="schedule-list">{programs.map((program) => <div className={`schedule-row ${program.live ? 'current-program' : ''}`} key={program.time}><span className="schedule-time">{program.time}</span><div className="schedule-marker"><span /></div><div className="schedule-copy"><div><h3>{program.title}</h3>{program.live && <span className="on-air-tag">No ar agora</span>}</div><p>{program.description}</p></div><Clock3 size={17} className="schedule-clock" /></div>)}</div>
        </section>

        <section className="styles-section section-block" id="estilos">
          <div className="content-width"><div className="styles-intro"><div><div className="eyebrow">Uma rádio, muitas histórias</div><h2>Toca na <span>Caranaíba</span></h2></div><p>Tem música para toda fase, todo gosto e todo momento. A trilha sonora de Minas vive aqui.</p></div><div className="styles-grid">{musicStyles.map((style, index) => <div className={`style-card style-${style.color}`} key={style.label}><span className="style-index">0{index + 1}</span><div className="style-icon">{index === 0 ? <Mic2 size={21} /> : index === 1 ? <Music2 size={21} /> : index === 2 ? <Headphones size={21} /> : <ListMusic size={21} />}</div><h3>{style.label}</h3><p>{style.detail}</p><ChevronRight className="style-arrow" size={18} /></div>)}</div></div>
        </section>

        <section className="qr-section content-width" id="acesso">
          <div className="qr-copy"><div className="eyebrow"><QrCode size={14} /> Acesso rápido ao site oficial</div><h2>A Rádio Caranaíba<br /><span>na palma da sua mão!</span></h2><p>Aponte a câmera do seu celular para o QR Code, acesse nosso site, ouça nossa programação e fique conectado com a Rádio Caranaíba onde estiver!</p><a className="qr-url" href={officialSiteUrl} target="_blank" rel="noreferrer">radiocaranaiba.netlify.app <ExternalLink size={14} /></a></div>
          <div className="qr-card"><div className="qr-frame"><canvas ref={qrCanvasRef} aria-label="QR Code do site oficial da Rádio Caranaíba" /></div><div className="qr-actions"><button className="outline-button" onClick={downloadQrCode}><Download size={15} /> Salvar QR Code</button><button className="primary-button" onClick={() => void shareQrCode()}><Share2 size={15} /> Compartilhar</button></div></div>
        </section>

        <section className="about-section content-width" id="sobre">
          <div className="about-emblem"><div className="emblem-ring"><Radio size={31} /></div><span>Desde<br /><strong>Caranaíba</strong></span></div>
          <div className="about-copy"><div className="eyebrow">Muito mais que uma frequência</div><h2>Feita de gente,<br /><span>feita de história.</span></h2><p>A Rádio Caranaíba nasceu para estar perto. Celebramos a cultura, as vozes e as histórias de Nossa Senhora da Glória e de toda a nossa região.</p><button className="text-button" onClick={() => setActiveModal('contact')}>Fale com a rádio <ChevronRight size={16} /></button></div>
          <div className="about-quote"><span className="quote-mark">“</span><p>A sua rádio, sempre com você!</p><span className="quote-line" /></div>
        </section>

        <section className="contact-banner content-width">
          <div><div className="eyebrow">A rádio quer ouvir você</div><h2>Tem um pedido,<br /><span>recado ou história?</span></h2></div>
          <div className="contact-actions"><button className="primary-button" onClick={() => setActiveModal('request')}><Music2 size={17} /> Peça sua música</button><button className="outline-button light-button" onClick={() => setActiveModal('contact')}><MessageCircle size={17} /> Fale com a rádio</button></div>
        </section>
      </main>

      <footer className="site-footer"><div className="content-width footer-content"><div className="brand footer-brand"><span className="brand-mark"><Radio size={18} /></span><span><strong>Rádio</strong> Caranaíba</span></div><p>Caranaíba, Minas Gerais · Música, informação e alegria.</p><div className="social-links"><button aria-label="Instagram"><Instagram size={17} /></button><button aria-label="Facebook"><Facebook size={17} /></button><button aria-label="YouTube"><Youtube size={18} /></button></div></div></footer>

      <div className="persistent-player"><div className="persistent-info"><span className="mini-live-dot" /><span><strong>{isPlaying ? 'Rádio Caranaíba' : 'Ouça a Caranaíba'}</strong><small>{isPlaying ? 'Ao vivo agora' : 'Clique para começar'}</small></span></div><div className="persistent-wave">{[12, 22, 16, 28, 19, 30, 15].map((height, index) => <i className={isPlaying ? 'wave-active' : ''} key={index} style={{ height: `${height}px`, animationDelay: `${index * 0.1}s` }} />)}</div><button className="persistent-play" onClick={isPlaying ? pauseRadio : () => void playRadio()} aria-label={isPlaying ? 'Pausar' : 'Reproduzir'}>{isPlaying ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}</button></div>

      {activeModal && <div className="modal-backdrop" role="presentation" onClick={closeModal}><div className="modal-card" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={closeModal} aria-label="Fechar"><X size={19} /></button>{activeModal === 'request' ? <><div className="modal-icon"><Music2 size={21} /></div><div className="eyebrow">Mande seu pedido</div><h2>Qual música você quer ouvir?</h2><p>Envie sua sugestão para a equipe da Caranaíba. Ela pode aparecer na próxima programação.</p><label>Seu nome<input placeholder="Como podemos te chamar?" /></label><label>Música e artista<input placeholder="Ex.: Evidências — Chitãozinho & Xororó" /></label><button className="primary-button full-button" onClick={closeModal}><Send size={17} /> Enviar pedido</button></> : <><div className="modal-icon"><MessageCircle size={21} /></div><div className="eyebrow">Fale com a Caranaíba</div><h2>Estamos aqui para ouvir você.</h2><p>Use este espaço para mandar um recado, contar sua história ou falar sobre uma parceria.</p><label>Seu nome<input placeholder="Como podemos te chamar?" /></label><label>Seu recado<textarea placeholder="Escreva sua mensagem..." rows={4} /></label><button className="primary-button full-button" onClick={closeModal}><Send size={17} /> Enviar mensagem</button></>}</div></div>}
      {installGuideOpen && <div className="modal-backdrop" role="presentation" onClick={() => setInstallGuideOpen(false)}><div className="modal-card install-modal" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={() => setInstallGuideOpen(false)} aria-label="Fechar"><X size={19} /></button><div className="modal-icon"><Smartphone size={21} /></div><div className="eyebrow">Rádio Caranaíba no seu aparelho</div><h2>Instalar a rádio</h2>{isIos ? <p>No iPhone ou iPad: toque em <strong>Compartilhar</strong> no navegador, escolha <strong>Adicionar à Tela de Início</strong> e confirme.</p> : <p>Abra o menu do navegador e escolha <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong>. A rádio abrirá como um aplicativo.</p>}<button className="primary-button full-button" onClick={() => setInstallGuideOpen(false)}>Entendi</button></div></div>}
    </div>
  );
}

export default App;
