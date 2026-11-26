import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import './_group.css';
import {
  ArrowUpRight, BadgeCheck, Bookmark, Camera, Check, Clapperboard,
  FileText, Heart, Image as ImageIcon, MapPin, Menu, MoreHorizontal, Pencil,
  Play, Plus, Settings2, Share2, Sparkles, Store, Video, X,
} from 'lucide-react';

type PublicationFilter = 'Tout' | 'Photos' | 'Vidéos' | 'Reels' | 'J’aime';
type ProfileSection = 'Publications' | 'Moments' | 'Boutique' | 'À propos' | 'Brouillons' | 'Reposts' | 'Favoris';

const filters: { label: PublicationFilter; icon: typeof FileText }[] = [
  { label: 'Tout', icon: FileText },
  { label: 'Photos', icon: ImageIcon },
  { label: 'Vidéos', icon: Video },
  { label: 'Reels', icon: Play },
  { label: 'J’aime', icon: Heart },
];
const sections: ProfileSection[] = ['Publications', 'Moments', 'Boutique', 'À propos', 'Brouillons', 'Reposts', 'Favoris'];

export function ProfileRefresh() {
  const [bio, setBio] = useState('');
  const [bioDraft, setBioDraft] = useState('');
  const [bioOpen, setBioOpen] = useState(false);
  const [bannerOpen, setBannerOpen] = useState(false);
  const [bannerPreview, setBannerPreview] = useState('');
  const [bannerSaved, setBannerSaved] = useState('');
  const [filter, setFilter] = useState<PublicationFilter>('Tout');
  const [section, setSection] = useState<ProfileSection>('Publications');
  const [studioOpen, setStudioOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  function chooseBanner(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) setBannerPreview(URL.createObjectURL(file));
  }
  function saveBio(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBio(bioDraft.trim());
    setBioOpen(false);
    setNotice('Aperçu mis à jour sur cette maquette.');
  }
  function saveBanner() {
    setBannerSaved(bannerPreview);
    setBannerOpen(false);
    setNotice('Bannière appliquée à cet aperçu uniquement.');
  }

  return (
    <main className="creator-profile-mockup min-h-[100dvh] pb-28 text-white">
      <div className="mx-auto max-w-6xl px-4 pb-8 pt-4 sm:px-7 lg:px-9">
        <header className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-300/20 bg-cyan-300/[.08] text-cyan-200">
              <Sparkles size={17} />
            </div>
            <div>
              <p className="font-display text-[13px] font-bold tracking-[.19em] text-white">NEXORA</p>
              <p className="mt-0.5 text-[9px] font-semibold uppercase tracking-[.2em] text-ink-400">Espace créateur</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Partager le profil" onClick={() => setNotice('Partage non connecté dans cette maquette.')} className="rounded-xl border border-white/[.08] bg-white/[.03] p-2.5 text-ink-200 transition hover:border-cyan-300/30 hover:text-white">
              <Share2 size={17} />
            </button>
            <button type="button" aria-label="Paramètres du profil" onClick={() => setNotice('Les paramètres ne sont pas connectés dans cette maquette.')} className="rounded-xl border border-white/[.08] bg-white/[.03] p-2.5 text-ink-200 transition hover:border-cyan-300/30 hover:text-white">
              <Settings2 size={17} />
            </button>
            <button type="button" aria-label="Ouvrir le menu" onClick={() => setNotice('Menu du profil')} className="rounded-xl border border-white/[.08] bg-white/[.03] p-2.5 text-ink-200 sm:hidden">
              <Menu size={17} />
            </button>
          </div>
        </header>

        <section className="overflow-hidden rounded-[1.65rem] border border-white/[.075] bg-[#0c1222] shadow-[0_30px_90px_-55px_rgba(0,212,255,.32)]">
          <div className="relative h-40 overflow-hidden sm:h-52">
            {bannerSaved ? (
              <img src={bannerSaved} alt="Aperçu de la bannière choisie" className="h-full w-full object-cover" />
            ) : (
              <div className="absolute inset-0 overflow-hidden bg-[#111c31]">
                <div className="absolute -right-8 -top-28 h-72 w-[60%] rotate-[-17deg] border border-cyan-200/10 bg-cyan-200/[.035]" />
                <div className="absolute right-[18%] -top-12 h-72 w-[26%] rotate-[-17deg] border border-indigo-200/10 bg-indigo-200/[.035]" />
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_0%,rgba(0,212,255,.13),transparent_48%),linear-gradient(100deg,#0c1424_0%,transparent_75%)]" />
                <div className="absolute bottom-5 left-6 font-display text-[10px] font-semibold tracking-[.32em] text-white/30 sm:left-9">YOUR SPACE, YOUR SIGNAL</div>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-b from-[#070b13]/10 via-transparent to-[#0c1222]" />
            <span className="absolute left-5 top-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#080b14]/55 px-3 py-1.5 text-[9px] font-bold uppercase tracking-[.2em] text-white/75 backdrop-blur-md sm:left-8">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-300" /> Créateur NEXORA
            </span>
            <button type="button" onClick={() => { setBannerPreview(bannerSaved); setBannerOpen(true); }} className="absolute right-4 top-4 inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#080b14]/65 px-3 py-2 text-[11px] font-semibold text-white backdrop-blur-md transition hover:border-cyan-200/40">
              <Camera size={14} /> Modifier la bannière
            </button>
          </div>

          <div className="relative px-5 pb-5 sm:px-8 sm:pb-7">
            <div className="-mt-12 flex flex-col items-center gap-4 sm:-mt-14 sm:flex-row sm:items-end sm:gap-5">
              <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-full border-[4px] border-[#0c1222] bg-gradient-to-br from-cyan-300/20 via-[#182640] to-indigo-300/20 shadow-[0_10px_35px_rgba(0,0,0,.38)] sm:h-28 sm:w-28">
                <Camera size={23} className="text-cyan-100/75" />
                <span className="absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full border-[3px] border-[#0c1222] bg-[#172438] text-cyan-200"><Plus size={14} /></span>
              </div>
              <div className="min-w-0 flex-1 pb-1 text-center sm:text-left">
                <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                  <h1 className="font-display text-[25px] font-semibold tracking-[-.04em] text-white sm:text-[30px]">Profil créateur</h1>
                  <BadgeCheck size={18} className="text-cyan-200/70" />
                </div>
                <p className="mt-1 text-sm text-ink-300">Nom d’utilisateur non renseigné</p>
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                  <span className="rounded-full border border-cyan-200/15 bg-cyan-200/[.06] px-2.5 py-1 text-[10px] font-semibold tracking-wide text-cyan-100/80">Créateur</span>
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-ink-400"><MapPin size={12} /> Localisation non renseignée</span>
                </div>
              </div>
              <button type="button" onClick={() => setStudioOpen(true)} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-blue px-4 py-3 text-xs font-bold text-[#08101c] shadow-[0_10px_28px_rgba(0,212,255,.12)] transition hover:-translate-y-0.5 sm:mb-1 sm:w-auto">
                <Clapperboard size={15} /> Studio Créateur <ArrowUpRight size={14} />
              </button>
            </div>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-start">
              <div className="min-w-0 flex-1 text-center sm:text-left">
                {bio ? (
                  <p className="mx-auto max-w-2xl whitespace-pre-line text-[13px] leading-6 text-ink-100 sm:mx-0">{bio}</p>
                ) : (
                  <p className="text-[13px] leading-6 text-ink-400">Présentez votre univers, vos créations et ce que votre communauté peut attendre ici.</p>
                )}
              </div>
              <button type="button" onClick={() => { setBioDraft(bio); setBioOpen(true); }} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-white/[.09] bg-white/[.025] px-3.5 py-2.5 text-xs font-semibold text-ink-100 transition hover:border-cyan-200/30 hover:text-white">
                <Pencil size={13} /> {bio ? 'Modifier la bio' : 'Ajouter une bio'}
              </button>
            </div>

            <div className="mt-6 grid grid-cols-2 overflow-hidden rounded-2xl border border-white/[.07] bg-[#080d19]/65 sm:grid-cols-4">
              {[
                ['—', 'Abonnements'],
                ['—', 'Abonnés'],
                ['—', 'J’aime reçus'],
                ['—', 'Publications'],
              ].map(([value, label], index) => (
                <div key={label} className={`px-3 py-4 text-center ${index > 0 ? 'border-l border-white/[.06]' : ''} ${index > 1 ? 'border-t border-white/[.06] sm:border-t-0' : ''}`}>
                  <p className="font-display text-xl font-semibold tracking-tight text-white/85">{value}</p>
                  <p className="mt-1 text-[9px] font-semibold uppercase tracking-[.15em] text-ink-400">{label}</p>
                </div>
              ))}
            </div>
            <p className="mt-2 text-right text-[9px] text-ink-500">Statistiques indisponibles dans cet aperçu</p>
          </div>
        </section>

        <section className="mt-7" aria-label="Temps forts">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-semibold text-white">Moments</h2>
              <p className="mt-1 text-[11px] text-ink-400">Les temps forts de votre profil</p>
            </div>
            <button type="button" onClick={() => setNotice('Ajout de moment non disponible dans cet aperçu.')} className="inline-flex items-center gap-1.5 rounded-full border border-white/[.09] px-3 py-2 text-[11px] font-semibold text-ink-200 transition hover:border-cyan-200/30 hover:text-white"><Plus size={13} /> Ajouter</button>
          </div>
          <div className="flex min-h-[112px] items-center gap-4 overflow-x-auto rounded-2xl border border-white/[.055] bg-[#0b1020]/75 px-4 py-4">
            <button type="button" onClick={() => setNotice('Un nouveau moment pourra être ajouté quand les publications seront disponibles.')} className="w-[70px] shrink-0 text-center">
              <span className="mx-auto flex h-[62px] w-[62px] items-center justify-center rounded-full border border-dashed border-ink-500 bg-white/[.025] text-ink-300"><Plus size={21} /></span>
              <span className="mt-1.5 block text-[10px] text-ink-300">Nouveau</span>
            </button>
            <p className="max-w-xs text-xs leading-5 text-ink-400">Aucun moment épinglé pour le moment. Vos sélections apparaîtront ici.</p>
          </div>
        </section>

        <section className="mt-7" aria-label="Contenus du profil">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[.22em] text-cyan-200/75">Votre espace public</p>
              <h2 className="mt-1 font-display text-xl font-semibold tracking-tight text-white">{section}</h2>
            </div>
            <button type="button" onClick={() => setNotice('Aucun contenu disponible pour organiser.')} className="inline-flex items-center gap-2 rounded-xl border border-white/[.08] px-3 py-2.5 text-[11px] font-semibold text-ink-200 sm:hidden">
              <MoreHorizontal size={16} /> Options
            </button>
          </div>
          <nav aria-label="Sections du profil" className="scrollbar-hide flex gap-1 overflow-x-auto rounded-2xl border border-white/[.06] bg-[#0b1020]/85 p-1.5">
            {sections.map((item) => (
              <button key={item} type="button" onClick={() => setSection(item)} className={`shrink-0 rounded-xl px-3 py-2.5 text-[11px] font-semibold transition sm:px-4 ${section === item ? 'bg-white/[.08] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,.045)]' : 'text-ink-400 hover:bg-white/[.035] hover:text-ink-100'}`}>
                {item}
              </button>
            ))}
          </nav>

          {section === 'Publications' && (
            <>
              <div role="tablist" aria-label="Filtres de publications" className="scrollbar-hide mt-4 flex gap-2 overflow-x-auto">
                {filters.map(({ label, icon: Icon }) => (
                  <button key={label} type="button" role="tab" aria-selected={filter === label} onClick={() => setFilter(label)} className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-[11px] font-semibold transition ${filter === label ? 'border-cyan-200/25 bg-cyan-200/[.08] text-cyan-100' : 'border-white/[.07] bg-white/[.02] text-ink-300 hover:border-white/15 hover:text-white'}`}>
                    <Icon size={13} /> {label}
                  </button>
                ))}
              </div>
              <div className="mt-4 flex min-h-[260px] flex-col items-center justify-center rounded-[1.4rem] border border-dashed border-white/[.09] bg-[radial-gradient(ellipse_at_50%_0%,rgba(0,212,255,.045),transparent_55%),rgba(11,16,32,.5)] px-6 py-12 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[.07] bg-white/[.035] text-cyan-100/75">
                  {filter === 'Photos' ? <ImageIcon size={19} /> : filter === 'Vidéos' || filter === 'Reels' ? <Video size={19} /> : filter === 'J’aime' ? <Heart size={19} /> : <FileText size={19} />}
                </div>
                <h3 className="mt-4 font-display text-sm font-semibold text-ink-100">
                  {filter === 'Reels' ? 'Aucun Reel disponible' : filter === 'Photos' ? 'Aucune photo disponible' : filter === 'Vidéos' ? 'Aucune vidéo disponible' : filter === 'J’aime' ? 'Aucun J’aime à afficher' : 'Vos publications apparaîtront ici'}
                </h3>
                <p className="mt-1.5 max-w-sm text-xs leading-5 text-ink-400">
                  {filter === 'Reels' ? 'Les Reels sont un format spécifique de vidéo. Ils ne sont pas déduits automatiquement des autres vidéos.' : 'Aucun contenu de compte réel n’est chargé dans cette maquette.'}
                </p>
                {filter === 'Tout' && <button type="button" onClick={() => setNotice('La création n’est pas connectée à cette maquette.')} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-blue px-4 py-2.5 text-[11px] font-bold text-[#08101c]"><Plus size={14} /> Créer une publication</button>}
              </div>
            </>
          )}
          {section !== 'Publications' && (
            <div className="mt-4 flex min-h-[224px] flex-col items-center justify-center rounded-[1.4rem] border border-dashed border-white/[.09] bg-[#0b1020]/50 px-6 py-10 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/[.07] bg-white/[.035] text-ink-300">
                {section === 'Boutique' ? <Store size={18} /> : section === 'Favoris' ? <Bookmark size={18} /> : section === 'Moments' ? <Sparkles size={18} /> : <FileText size={18} />}
              </div>
              <p className="mt-3 text-sm font-medium text-ink-100">{section} — aucun élément disponible</p>
              <p className="mt-1 max-w-sm text-xs leading-5 text-ink-400">Cette section est conservée dans l’aperçu. Les données du compte ne sont pas chargées.</p>
            </div>
          )}
        </section>
      </div>

      <nav aria-label="Navigation principale" className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[.08] bg-[#080b14]/95 px-2 pb-[max(10px,env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl sm:hidden">
        <div className="mx-auto flex max-w-md items-center justify-around">
          {[
            { label: 'Accueil', icon: Clapperboard },
            { label: 'Découvrir', icon: Sparkles },
            { label: 'Créer', icon: Plus },
            { label: 'Activité', icon: Heart },
            { label: 'Profil', icon: BadgeCheck },
          ].map(({ label, icon: Icon }) => (
            <button type="button" key={label} onClick={() => label === 'Créer' ? setNotice('La création n’est pas connectée dans cette maquette.') : setNotice(`${label} n’est pas connecté dans cette maquette.`)} className={`flex min-w-[56px] flex-col items-center gap-1 rounded-lg px-2 py-1 text-[9px] ${label === 'Profil' ? 'text-cyan-200' : 'text-ink-400'}`}>
              <Icon size={18} strokeWidth={label === 'Profil' ? 2.2 : 1.8} /><span>{label}</span>
            </button>
          ))}
        </div>
      </nav>

      {notice && (
        <div role="status" className="fixed bottom-20 left-1/2 z-[70] flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-2 rounded-xl border border-cyan-200/15 bg-[#111a2b] px-4 py-3 text-xs text-ink-100 shadow-2xl sm:bottom-6">
          <span className="min-w-0">{notice}</span>
          <button type="button" aria-label="Fermer le message" onClick={() => setNotice('')} className="shrink-0 text-ink-300 hover:text-white"><X size={14} /></button>
        </div>
      )}

      {bioOpen && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/75 p-3 backdrop-blur-sm sm:items-center" onMouseDown={(event) => { if (event.currentTarget === event.target) setBioOpen(false); }}>
          <form onSubmit={saveBio} role="dialog" aria-modal="true" aria-labelledby="bio-title" className="w-full max-w-lg rounded-3xl border border-white/10 bg-[#101729] p-5 shadow-2xl sm:p-6">
            <div className="mb-4 flex items-start justify-between">
              <div><h2 id="bio-title" className="font-display text-lg font-semibold text-white">Votre bio</h2><p className="mt-1 text-xs text-ink-400">Décrivez votre univers en quelques lignes.</p></div>
              <button type="button" aria-label="Fermer" onClick={() => setBioOpen(false)} className="rounded-full border border-white/10 p-2 text-ink-300"><X size={15} /></button>
            </div>
            <label className="block text-xs font-medium text-ink-200">Biographie<textarea autoFocus rows={5} maxLength={280} value={bioDraft} onChange={(event) => setBioDraft(event.target.value)} placeholder="Ce que vous créez, votre approche, votre univers…" className="mt-2 w-full resize-y rounded-xl border border-white/10 bg-[#080d19] px-3.5 py-3 text-sm leading-6 text-white outline-none placeholder:text-ink-500 focus:border-cyan-200/35" /></label>
            <p className="mt-1 text-right text-[10px] text-ink-500">{bioDraft.length}/280</p>
            <div className="mt-5 flex gap-2"><button type="button" onClick={() => setBioOpen(false)} className="flex-1 rounded-xl border border-white/10 px-4 py-2.5 text-xs font-semibold text-ink-200">Annuler</button><button type="submit" className="flex-1 rounded-xl bg-gradient-blue px-4 py-2.5 text-xs font-bold text-[#08101c]"><Check size={14} className="mr-1.5 inline" />Appliquer à l’aperçu</button></div>
            <p className="mt-3 text-center text-[10px] text-ink-500">Modification locale à cette maquette, sans persistance.</p>
          </form>
        </div>
      )}

      {bannerOpen && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/75 p-3 backdrop-blur-sm sm:items-center" onMouseDown={(event) => { if (event.currentTarget === event.target) setBannerOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="banner-title" className="w-full max-w-xl rounded-3xl border border-white/10 bg-[#101729] p-5 shadow-2xl sm:p-6">
            <div className="mb-4 flex items-start justify-between">
              <div><h2 id="banner-title" className="font-display text-lg font-semibold text-white">Modifier la bannière</h2><p className="mt-1 text-xs text-ink-400">Prévisualisez votre image avant de l’appliquer.</p></div>
              <button type="button" aria-label="Fermer" onClick={() => setBannerOpen(false)} className="rounded-full border border-white/10 p-2 text-ink-300"><X size={15} /></button>
            </div>
            <div className="relative flex aspect-[3.5/1] items-center justify-center overflow-hidden rounded-2xl border border-white/[.08] bg-[#0a1120]">
              {bannerPreview ? <img src={bannerPreview} alt="Prévisualisation de la bannière" className="h-full w-full object-cover" /> : <div className="text-center"><Camera size={20} className="mx-auto text-ink-400" /><p className="mt-2 text-xs text-ink-400">Aucune image sélectionnée</p></div>}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 to-transparent" />
            </div>
            <input ref={inputRef} type="file" accept="image/*" onChange={chooseBanner} className="sr-only" aria-label="Choisir une image de bannière" />
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <button type="button" onClick={() => inputRef.current?.click()} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-xs font-semibold text-ink-100 hover:border-cyan-200/30"><Camera size={14} /> Choisir une image</button>
              <button type="button" disabled={!bannerPreview} onClick={saveBanner} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-blue px-4 py-3 text-xs font-bold text-[#08101c] disabled:cursor-not-allowed disabled:opacity-40"><Check size={14} /> Appliquer l’aperçu</button>
            </div>
            <p className="mt-3 text-center text-[10px] text-ink-500">Aucune image n’est envoyée. Le changement reste local à cette maquette.</p>
          </section>
        </div>
      )}

      {studioOpen && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/75 p-3 backdrop-blur-sm sm:items-center" onMouseDown={(event) => { if (event.currentTarget === event.target) setStudioOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="studio-title" className="w-full max-w-md rounded-3xl border border-white/10 bg-[#101729] p-6 text-center shadow-2xl">
            <button type="button" aria-label="Fermer" onClick={() => setStudioOpen(false)} className="float-right rounded-full border border-white/10 p-2 text-ink-300"><X size={15} /></button>
            <div className="mx-auto mt-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-200/15 bg-cyan-200/[.07] text-cyan-100"><Clapperboard size={22} /></div>
            <h2 id="studio-title" className="mt-4 font-display text-lg font-semibold text-white">Studio Créateur</h2>
            <p className="mt-2 text-xs leading-5 text-ink-400">Un accès direct aux outils de publication et de gestion de votre activité créateur.</p>
            <button type="button" onClick={() => { setStudioOpen(false); setNotice('Le Studio Créateur n’est pas connecté dans cet aperçu.'); }} className="mt-5 w-full rounded-xl bg-gradient-blue px-4 py-3 text-xs font-bold text-[#08101c]">Continuer vers le studio</button>
          </section>
        </div>
      )}
    </main>
  );
}
