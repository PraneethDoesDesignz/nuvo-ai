import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Breadcrumbs, ConfirmDialog, LoadingSpinner } from '../../../components';
import { ContactPanel } from '../components/ContactPanel';
import {
  Contact,
  ContactChange,
  Status,
  STATUSES,
  TrackerService,
} from '../services/tracker.service';

@Component({
  selector: 'app-tracker',
  imports: [Breadcrumbs, ConfirmDialog, ContactPanel, DatePipe, LoadingSpinner, RouterLink],
  templateUrl: './TrackerScreen.html',
  styleUrl: './TrackerScreen.css',
})
export class TrackerScreen implements OnInit {
  private readonly tracker = inject(TrackerService);

  protected readonly statuses = STATUSES;
  protected readonly contacts = signal<Contact[] | undefined>(undefined);
  protected readonly filter = signal<Status | 'All'>('All');
  protected readonly openId = signal<string | null>(null);
  protected readonly deleting = signal<Contact | null>(null);
  protected readonly busy = signal(false);
  protected readonly state = signal('');
  protected readonly error = signal('');

  protected readonly shown = computed(() =>
    this.contacts()?.filter((c) => this.filter() === 'All' || c.status === this.filter()),
  );
  protected readonly open = computed(() => this.contacts()?.find((c) => c.id === this.openId()));

  ngOnInit() {
    return this.load();
  }

  protected load() {
    return this.run("Couldn't load your tracker. Check your internet and try again.", async () =>
      this.contacts.set(await this.tracker.all()),
    );
  }

  protected count(status: Status) {
    return this.contacts()?.filter((c) => c.status === status).length ?? 0;
  }

  protected add() {
    return this.run("Couldn't add a contact. Try again.", async () => {
      const contact = await this.tracker.add();
      this.contacts.update((all) => [contact, ...all!]);
      this.filter.set('All');
      this.show(contact);
    });
  }

  protected show(contact: Contact) {
    this.state.set('');
    this.openId.set(contact.id);
  }

  /** Shows the change at once, and puts the old value back if it can't be saved. */
  protected async change(contact: Contact, change: ContactChange) {
    if (change.status && change.status !== 'To Contact' && !contact.contacted_on)
      change = { ...change, contacted_on: new Date().toLocaleDateString('en-CA') };
    const before = Object.fromEntries(
      Object.keys(change).map((key) => [key, contact[key as keyof Contact]]),
    );
    this.patch(contact.id, change);
    this.state.set('Saving…');
    this.error.set('');
    try {
      await this.tracker.update(contact.id, change);
      this.state.set('Saved');
    } catch {
      // Typed notes stay on screen, because they can't be typed again.
      if (!('notes' in change)) this.patch(contact.id, before);
      this.state.set("Couldn't save. Check your internet and try again.");
      this.error.set("Couldn't save your last change. Check your internet and try again.");
    }
  }

  protected askToDelete(contact: Contact) {
    this.error.set('');
    this.openId.set(null);
    this.deleting.set(contact);
  }

  protected remove() {
    const { id } = this.deleting()!;
    return this.run("Couldn't delete this contact. Try again.", async () => {
      await this.tracker.remove(id);
      this.contacts.update((all) => all!.filter((c) => c.id !== id));
      this.deleting.set(null);
    });
  }

  private patch(id: string, change: ContactChange) {
    this.contacts.update((all) => all!.map((c) => (c.id === id ? { ...c, ...change } : c)));
  }

  private async run(message: string, action: () => Promise<void>) {
    this.busy.set(true);
    this.error.set('');
    try {
      await action();
    } catch {
      this.error.set(message);
    } finally {
      this.busy.set(false);
    }
  }
}
