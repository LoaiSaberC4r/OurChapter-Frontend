import { Injectable, signal } from '@angular/core';

export type AuthChapter = 'login' | 'register' | 'forgot' | 'reset' | 'verify' | 'twofa';
export type AuthMood = 'login' | 'morning' | 'reassure' | 'guardian' | 'celebrate';
export type ChapterAction =
  | 'idle'
  | 'register-sealed'
  | 'envelope-opened'
  | 'key-unlocked'
  | 'email-sealed'
  | 'guardian-unlocked';

export interface PageCurlEvent {
  readonly seq: number;
  readonly direction: 'forward' | 'backward';
}

const CHAPTER_ORDER: Record<AuthChapter, number> = {
  login: 0,
  register: 1,
  forgot: 2,
  reset: 3,
  verify: 4,
  twofa: 5,
};

const CHAPTER_MOOD: Record<AuthChapter, AuthMood> = {
  login: 'login',
  register: 'morning',
  forgot: 'reassure',
  reset: 'reassure',
  verify: 'morning',
  twofa: 'guardian',
};

/**
 * Strictly in-memory presentation state for the Authentication Living Book.
 * Stores no credentials, tokens, emails, or persistent browser storage keys (ADR 003).
 */
@Injectable({ providedIn: 'root' })
export class AuthBookStateService {
  private curlSeq = 0;

  private readonly chapterState = signal<AuthChapter>('login');
  private readonly moodOverride = signal<AuthMood | null>(null);
  private readonly awakenedState = signal(false);
  private readonly curlState = signal<PageCurlEvent | null>(null);
  private readonly lightSweepState = signal(0);
  private readonly actionState = signal<ChapterAction>('idle');
  private readonly worldTransitionState = signal<'none' | 'member' | 'admin'>('none');

  readonly chapter = this.chapterState.asReadonly();
  readonly awakened = this.awakenedState.asReadonly();
  readonly curl = this.curlState.asReadonly();
  readonly lightSweep = this.lightSweepState.asReadonly();
  readonly action = this.actionState.asReadonly();
  readonly worldTransition = this.worldTransitionState.asReadonly();

  mood(): AuthMood {
    return this.moodOverride() ?? CHAPTER_MOOD[this.chapterState()];
  }

  enterChapter(next: AuthChapter, animateCurl = true) {
    const prev = this.chapterState();
    this.moodOverride.set(null);
    this.actionState.set('idle');
    this.worldTransitionState.set('none');
    if (prev !== next) {
      this.chapterState.set(next);
      if (animateCurl && this.awakenedState()) {
        const direction = CHAPTER_ORDER[next] >= CHAPTER_ORDER[prev] ? 'forward' : 'backward';
        this.triggerCurl(direction);
      }
    }
  }

  markAwakened() {
    if (!this.awakenedState()) {
      this.awakenedState.set(true);
      this.triggerLightSweep();
    }
  }

  triggerCurl(direction: 'forward' | 'backward') {
    this.curlState.set({ seq: ++this.curlSeq, direction });
    this.triggerLightSweep();
  }

  triggerLightSweep() {
    this.lightSweepState.update((n) => n + 1);
  }

  triggerAction(action: ChapterAction, celebrate = false) {
    this.actionState.set(action);
    if (celebrate) {
      this.moodOverride.set('celebrate');
      this.triggerLightSweep();
    }
  }

  beginWorldTransition(kind: 'member' | 'admin') {
    this.worldTransitionState.set(kind);
    if (kind === 'member') {
      this.moodOverride.set('celebrate');
      this.triggerLightSweep();
    }
  }

  resetWorldTransition() {
    this.worldTransitionState.set('none');
    this.moodOverride.set(null);
  }
}
