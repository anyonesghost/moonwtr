// Per-piece "process" markers (mint): the creative intention on the title card, and one rail stop per
// design decision (Perspective, Light, Palette...). Copy comes from src/content/work/<id>.md.
// Unlike lore hotspots these aren't pinned to the art: each decision is a stop on the progress rail that
// scrolls to its moment in the piece and opens a text card.

export interface Decision {
  label: string;
  body: string;
}

export interface ProcessDeps {
  stage: HTMLElement; // the text card lives here
  railMain: HTMLElement; // rail stops live here
  frameCount: number;
  intention?: string;
  decisions: Decision[];
  gotoFrame: (index: number) => void; // scroll to a frame of this piece
  avoid?: number[]; // frame indices of other rail stops (lore) to keep clear of
}

// Decisions are spread evenly between these fractions of the piece, clear of the title and the dip.
const SPAN: [number, number] = [0.16, 0.84];

interface Stop {
  el: HTMLButtonElement;
  index: number;
  passed: boolean;
  decision: Decision;
}

export class PieceProcess {
  private stops: Stop[] = [];
  private card: HTMLElement;
  private eyebrow: HTMLElement;
  private body: HTMLElement;
  private shown: Stop | 'intention' | null = null;
  private onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') this.close();
  };
  private onDoc = (e: MouseEvent) => {
    if (!(e.target as Element).closest('.pcard, .rail__stop.kind-process, .title__intent')) this.close();
  };

  constructor(private d: ProcessDeps) {
    const card = document.createElement('aside');
    card.className = 'pcard kind-process';
    card.setAttribute('aria-live', 'polite');
    card.innerHTML = `<p class="pcard__eyebrow"></p><p class="pcard__body"></p><button class="pcard__close" type="button" aria-label="Close">&times;</button>`;
    this.card = card;
    this.eyebrow = card.querySelector('.pcard__eyebrow')!;
    this.body = card.querySelector('.pcard__body')!;
    card.querySelector('.pcard__close')!.addEventListener('click', () => this.close());
    d.stage.append(card);

    const n = d.decisions.length;
    const last = d.frameCount - 1;
    d.decisions.forEach((decision, k) => {
      const f = n === 1 ? 0.5 : SPAN[0] + ((SPAN[1] - SPAN[0]) * k) / (n - 1);
      let index = Math.round(f * last);
      // keep clear of lore stops: slide later (or earlier near the end) until ~6% of the rail apart
      const clear = (i: number) => (d.avoid ?? []).every((a) => Math.abs(a - i) > last * 0.06);
      const dir = index > last * 0.8 ? -1 : 1;
      while (!clear(index) && index > 0 && index < last) index += dir;
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'rail__stop kind-process';
      el.style.top = `${(index / last) * 100}%`;
      el.setAttribute('aria-label', `Decision: ${decision.label}`);
      el.innerHTML = `<span class="rail__label"></span>`;
      el.querySelector('.rail__label')!.textContent = decision.label;
      el.addEventListener('pointerdown', (e) => e.stopPropagation());
      const stop: Stop = { el, index, passed: false, decision };
      el.addEventListener('click', () => {
        d.gotoFrame(index);
        this.show(stop);
      });
      d.railMain.querySelector('.rail__stops')!.append(el);
      this.stops.push(stop);
    });

    window.addEventListener('keydown', this.onKey);
    document.addEventListener('click', this.onDoc);
  }

  private show(what: Stop | 'intention') {
    this.shown = what;
    if (what === 'intention') {
      this.eyebrow.textContent = 'Intention';
      this.body.textContent = this.d.intention ?? '';
    } else {
      this.eyebrow.textContent = `Decision · ${what.decision.label}`;
      this.body.textContent = what.decision.body;
    }
    this.card.classList.add('is-open');
  }

  openIntention() {
    if (this.d.intention) this.show('intention');
  }

  /** Toggle the intention card (the marker on the title card). */
  toggleIntention() {
    if (this.shown === 'intention') this.close();
    else this.openIntention();
  }

  get intentionOpen() {
    return this.shown === 'intention';
  }

  close() {
    this.shown = null;
    this.card.classList.remove('is-open');
  }

  /** Call every tick with the displayed frame index; fills each stop once its moment has passed. */
  update(index: number) {
    for (const s of this.stops) {
      const passed = index >= s.index;
      if (passed !== s.passed) {
        s.passed = passed;
        s.el.classList.toggle('is-passed', passed);
      }
    }
  }

  destroy() {
    window.removeEventListener('keydown', this.onKey);
    document.removeEventListener('click', this.onDoc);
    for (const s of this.stops) s.el.remove();
    this.card.remove();
    this.stops = [];
  }
}
