import type { TutorRequest, TutorResponse } from './types';

export interface TutorEngine {
  readonly name: string;
  respond(request: TutorRequest): Promise<TutorResponse>;
}
