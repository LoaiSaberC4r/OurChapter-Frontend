import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { AuthBookStateService } from './auth-book.state';

describe('AuthBookStateService', () => {
  it('tracks chapter transitions, curl directions, post-confirmation actions and world transitions in memory only', () => {
    TestBed.configureTestingModule({});
    const book = TestBed.inject(AuthBookStateService);

    expect(book.chapter()).toBe('login');
    expect(book.mood()).toBe('login');
    expect(book.awakened()).toBe(false);

    book.markAwakened();
    expect(book.awakened()).toBe(true);

    book.enterChapter('register');
    expect(book.chapter()).toBe('register');
    expect(book.mood()).toBe('morning');
    expect(book.curl()?.direction).toBe('forward');

    book.enterChapter('login');
    expect(book.chapter()).toBe('login');
    expect(book.curl()?.direction).toBe('backward');

    book.enterChapter('forgot');
    book.triggerAction('envelope-opened', false);
    expect(book.action()).toBe('envelope-opened');
    expect(book.mood()).toBe('reassure');

    book.triggerAction('key-unlocked', true);
    expect(book.mood()).toBe('celebrate');

    book.beginWorldTransition('admin');
    expect(book.worldTransition()).toBe('admin');

    book.beginWorldTransition('member');
    expect(book.worldTransition()).toBe('member');
    expect(book.mood()).toBe('celebrate');

    book.resetWorldTransition();
    expect(book.worldTransition()).toBe('none');
  });
});
