import { Component, computed, input } from '@angular/core';
import { ResumeScore } from '../utils/scoreResume';

@Component({
  selector: 'app-score-dashboard',
  templateUrl: './ScoreDashboard.html',
  styleUrl: './ScoreDashboard.css',
})
export class ScoreDashboard {
  readonly score = input.required<ResumeScore>();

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
  protected readonly reachable = computed(() => {
    const { total, gaps } = this.score();
    const gain = gaps.slice(0, 3).reduce((sum, gap) => sum + gap.points, 0);
    return Math.min(100, Math.round(total + gain));
  });
}

function levelOf(percent: number) {
  if (percent >= 75) return { name: 'high', label: 'Strong' };
  if (percent >= 50) return { name: 'mid', label: 'Getting there' };
  return { name: 'low', label: 'Needs work' };
}
