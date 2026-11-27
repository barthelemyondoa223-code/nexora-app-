import { ApiError } from '@google/genai';

export function googleAiFailure(error: unknown): { status: number; message: string } {
  if (!(error instanceof ApiError)) {
    return {
      status: 503,
      message: 'Le service Google AI est temporairement indisponible. Veuillez réessayer dans quelques instants.',
    };
  }

  if (error.status === 429) {
    return {
      status: 429,
      message: 'La limite de requêtes Google AI est atteinte. Veuillez réessayer dans quelques instants; si le problème persiste, vérifiez les quotas et la facturation du projet Google.',
    };
  }

  if (error.status === 503) {
    return {
      status: 503,
      message: 'Le service Google AI est très demandé. Veuillez réessayer dans quelques instants.',
    };
  }

  if (error.status === 401 || error.status === 403) {
    return {
      status: 503,
      message: 'La clé Gemini configurée ne permet pas d’utiliser Google AI. Vérifiez la clé, le projet et ses autorisations.',
    };
  }

  if (error.status === 404) {
    return {
      status: 503,
      message: 'Le modèle Google AI configuré n’est pas disponible pour cette clé ou ce projet.',
    };
  }

  return {
    status: 503,
    message: 'La génération Google AI a échoué. Veuillez réessayer dans quelques instants.',
  };
}
