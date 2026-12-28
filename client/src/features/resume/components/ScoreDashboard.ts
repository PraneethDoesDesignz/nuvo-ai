import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { ResumeScore } from '../utils/scoreResume';

@Component({
  selector: 'app-score-dashboard',
  imports: [NgTemplateOutlet],
  templateUrl: './ScoreDashboard.html',
  styleUrl: './ScoreDashboard.css',
})
export class ScoreDashboard {
  readonly score = input.required<ResumeScore>();
  /** Says which version of the resume this is, when there are two. */
  readonly note = input('');

  protected readonly level = computed(() => levelOf(this.score().total));
  protected readonly areas = computed(() =>
    this.score()
      .areas.map((area) => ({ ...area, percent: Math.round((area.points / area.max) * 100) }))
      .map((area) => ({ ...area, level: levelOf(area.percent).name }))
      .sort((a, b) => b.percent - a.percent),
  );
  protected readonly results = computed(() => {
    const { measured, clear, none } = this.score().results;
    return [
      { name: 'Has a number', key: 'measured', count: measured },
      { name: 'Says what changed', key: 'clear', count: clear },
      { name: 'No result yet', key: 'none', count: none },
    ];
  });
  protected readonly lines = computed(() => this.results().reduce((sum, r) => sum + r.count, 0));
  protected readonly skillGroups = computed(() => {
    const { skills } = this.score();
    return [
      { name: 'Shown in your work', shown: true, skills: skills.filter((s) => s.shown) },
      { name: 'Only listed', shown: false, skills: skills.filter((s) => !s.shown) },
    ].filter((group) => group.skills.length);
  });
  protected readonly reach = computed(() => {
    const { wording, fact } = this.score().reach;
    return [
      { name: 'From better wording', points: wording },
      { name: 'From facts you add', points: fact },
    ].filter((part) => part.points);
  });
}

function levelOf(percent: number) {
  if (percent >= 85) return { name: 'high', label: 'Strong' };
  if (percent >= 65) return { name: 'mid', label: 'Getting there' };
  return { name: 'low', label: 'Needs work' };
}
