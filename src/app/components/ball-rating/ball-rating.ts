import { Component, computed, input, output, signal } from '@angular/core';
import { buildImageUrl } from '../../utils/tools';

const BALLS = [1, 2, 3, 4, 5];

/** Shows a rating from 1 to 5 as ball images. With `editable`, clicking a ball chooses that rating. */
@Component({
  standalone: true,
  selector: 'app-ball-rating',
  templateUrl: './ball-rating.html',
  styleUrl: './ball-rating.css',
})
export class BallRating {
  /** Null or missing means the recipe has not been rated. */
  rating = input<number | null>();
  editable = input(false);
  /** The rating just chosen, or null when it was cleared. */
  rated = output<number | null>();

  protected readonly balls = BALLS;
  /** The ball under the mouse, so its rating can be seen before choosing it. */
  protected preview = signal<number | null>(null);
  protected lit = computed(() => this.preview() ?? this.rating() ?? 0);

  protected choose(rating: number | null) {
    this.preview.set(null);
    this.rated.emit(rating);
  }

  protected imageUrl(ball: number): string {
    return buildImageUrl(`/rating/${ball}.webp`);
  }
}
