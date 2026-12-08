<template>
  <section class="photo-gallery" aria-labelledby="photo-gallery-title">
    <div class="photo-gallery__head">
      <h2 id="photo-gallery-title" class="photo-gallery__title">Galerie photos</h2>
    </div>

    <hr class="photo-gallery__divider">

    <form
      class="photo-form"
      novalidate
      aria-labelledby="photo-form-title"
      @submit.prevent="handleSubmit"
      @input="resetFeedback"
    >
      <h3 id="photo-form-title" class="photo-form__title">Ajouter une photo</h3>

      <!-- Fichier : l'input est invisible mais reste dans le label, donc cliquable et accessible au clavier -->
      <div class="photo-form__group">
        <label class="photo-gallery__drop" :class="{ 'photo-gallery__drop--error': errors.picture }">
          <input
            ref="fileInput"
            type="file"
            :accept="PICTURE_TYPES.join(',')"
            class="photo-gallery__input"
            :aria-invalid="errors.picture ? 'true' : undefined"
            :aria-describedby="errors.picture ? 'picture-hint error-picture' : 'picture-hint'"
            @change="onFileChange"
          >
          <!-- alt vide : l'image est décorative, le nom du fichier est déjà écrit juste en dessous -->
          <img v-if="previewUrl" :src="previewUrl" alt="" class="photo-gallery__preview">
          <span v-else class="photo-gallery__plus" aria-hidden="true">+</span>
          <span class="photo-gallery__drop-label">
            {{ file ? file.name : 'Choisir une photo' }}
            <span class="photo-form__required" aria-hidden="true">*</span>
          </span>
        </label>
        <p id="picture-hint" class="photo-form__hint">JPEG, PNG ou WebP, {{ maxSizeLabel }} maximum</p>
        <p v-if="errors.picture" id="error-picture" class="photo-form__error" role="alert">{{ errors.picture }}</p>
      </div>

      <div class="photo-form__fields">
        <!-- Série -->
        <div class="photo-form__group">
          <label for="seriesId" class="photo-form__label">Série <span class="photo-form__required" aria-hidden="true">*</span></label>
          <select
            id="seriesId"
            v-model="form.seriesId"
            class="photo-form__input"
            :class="{ 'photo-form__input--error': errors.seriesId }"
            required
            :aria-invalid="errors.seriesId ? 'true' : undefined"
            :aria-describedby="errors.seriesId ? 'error-seriesId' : undefined"
          >
            <option :value="0" disabled>Choisir une série</option>
            <optgroup v-for="(list, artist) in seriesByArtist" :key="artist" :label="artist">
              <option v-for="serie in list" :key="serie.id" :value="serie.id">{{ serie.title }}</option>
            </optgroup>
          </select>
          <p v-if="errors.seriesId" id="error-seriesId" class="photo-form__error" role="alert">{{ errors.seriesId }}</p>
        </div>

        <!-- Titre -->
        <div class="photo-form__group">
          <label for="title" class="photo-form__label">Titre <span class="photo-form__required" aria-hidden="true">*</span></label>
          <input
            id="title"
            type="text"
            v-model.trim="form.title"
            :maxlength="PICTURE_LIMITS.titleMax"
            class="photo-form__input"
            :class="{ 'photo-form__input--error': errors.title }"
            required
            :aria-invalid="errors.title ? 'true' : undefined"
            :aria-describedby="errors.title ? 'error-title' : undefined"
          >
          <p v-if="errors.title" id="error-title" class="photo-form__error" role="alert">{{ errors.title }}</p>
        </div>

        <!-- Description -->
        <div class="photo-form__group">
          <label for="description" class="photo-form__label">Description (facultative)</label>
          <textarea
            id="description"
            v-model="form.description"
            :maxlength="PICTURE_LIMITS.descriptionMax"
            rows="4"
            class="photo-form__input photo-form__textarea"
            :class="{ 'photo-form__input--error': errors.description }"
            :aria-invalid="errors.description ? 'true' : undefined"
            :aria-describedby="errors.description ? 'error-description' : undefined"
          ></textarea>
          <p v-if="errors.description" id="error-description" class="photo-form__error" role="alert">{{ errors.description }}</p>
        </div>

        <div class="photo-form__actions">
          <p class="photo-form__note"><span aria-hidden="true">*</span> Champs obligatoires</p>
          <button
            type="submit"
            class="photo-form__submit"
            :disabled="status === 'loading'"
            :aria-busy="status === 'loading'"
          >
            {{ status === 'loading' ? 'Envoi en cours…' : 'Ajouter la photo' }}
          </button>
        </div>

        <!-- Retour après l'envoi -->
        <p v-if="status === 'success' && lastPicture" class="photo-form__feedback photo-form__feedback--success" role="status">
          La photo « {{ lastPicture.title }} » a bien été enregistrée ({{ lastPicture.status.toLowerCase() }}).
        </p>
        <p v-if="status === 'error'" class="photo-form__feedback photo-form__feedback--error" role="alert">
          {{ serverMessage }}
        </p>
      </div>
    </form>

    <!-- Dernière photo enregistrée : le vrai fichier .webp servi par le serveur, plus l'aperçu local -->
    <section v-if="lastPicture" class="photo-saved" aria-labelledby="photo-saved-title">
      <h3 id="photo-saved-title" class="photo-form__title">Dernière photo ajoutée</h3>
      <figure class="photo-saved__figure">
        <!-- alt vide : la légende juste en dessous nomme déjà la photo -->
        <img :src="lastPicture.url" alt="" class="photo-saved__img">
        <figcaption class="photo-saved__caption">
          {{ lastPicture.title }}
          <span class="photo-saved__status">{{ lastPicture.status }}</span>
        </figcaption>
      </figure>
    </section>
  </section>
</template>

<script setup lang="ts">
import {
  PICTURE_LIMITS,
  PICTURE_TYPES,
  validatePictureFields,
  validatePictureFile,
  type PictureFieldErrors,
} from '#shared/utils/pictureRules'

definePageMeta({ layout: 'coulisses' })

const maxSizeLabel = `${PICTURE_LIMITS.fileMaxBytes / 1024 / 1024} Mo`

// Forme des données échangées avec le serveur
interface SeriesOption { id: number, title: string, artist: string }
interface SavedPicture { id: number | null, title: string, url: string, status: string }

// Séries pour la liste déroulante (GET /api/coulisses/series)
const { data: series } = await useFetch<SeriesOption[]>('/api/coulisses/series', { default: () => [] })

// Regroupe les séries par artiste, pour les <optgroup> : { 'Artiste Test': [série, série], ... }
const seriesByArtist = computed(() => {
  const groups: Record<string, SeriesOption[]> = {}
  for (const serie of series.value) {
    (groups[serie.artist] ??= []).push(serie)
  }
  return groups
})

// Valeurs initiales, réutilisées pour vider le formulaire après un envoi réussi.
// seriesId vaut 0 tant qu'aucune série n'est choisie (valeur refusée par la validation)
const emptyForm = () => ({ title: '', description: '', seriesId: 0 })

const form = ref(emptyForm())
const file = ref<File | null>(null)
const fileInput = ref<HTMLInputElement | null>(null) // l'élément <input type="file">, pour pouvoir le vider
const errors = ref<PictureFieldErrors & { picture?: string }>({})
const status = ref<'idle' | 'loading' | 'success' | 'error'>('idle')
const serverMessage = ref('')

// Dernière photo enregistrée, telle que renvoyée par le serveur (réponse 201 de POST /api/pictures)
const lastPicture = ref<SavedPicture | null>(null)

// Un input de fichier ne fonctionne pas avec v-model : on récupère le fichier choisi à la main
function onFileChange(event: Event) {
  file.value = (event.target as HTMLInputElement).files?.[0] ?? null
}

// Aperçu de la photo choisie : une adresse temporaire "blob:" qui pointe vers le fichier en mémoire
const previewUrl = ref<string | null>(null)

// À chaque changement de fichier : on libère l'ancienne adresse, puis on en crée une nouvelle
watch(file, (newFile) => {
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
  previewUrl.value = newFile && PICTURE_TYPES.includes(newFile.type) ? URL.createObjectURL(newFile) : null
})

// En quittant la page, on libère la dernière adresse
onBeforeUnmount(() => {
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
})

// Mêmes règles que le serveur, pour prévenir l'utilisateur avant même l'envoi
function validate(): boolean {
  const pictureError = validatePictureFile(file.value)
  const fieldErrors = validatePictureFields(form.value)
  errors.value = pictureError ? { picture: pictureError, ...fieldErrors } : fieldErrors
  return Object.keys(errors.value).length === 0
}

// Masque le message de succès ou d'erreur dès que l'utilisateur modifie un champ
function resetFeedback() {
  if (status.value === 'success' || status.value === 'error') {
    status.value = 'idle'
  }
}

async function handleSubmit() {
  // "!file.value" : déjà vérifié par validate(), mais TypeScript a besoin de le voir ici
  if (!validate() || !file.value) return

  // Un fichier ne peut pas s'envoyer en JSON : FormData produit un corps en multipart/form-data,
  // avec les mêmes noms de champs que ceux lus par la route
  const body = new FormData()
  body.append('picture', file.value)
  body.append('title', form.value.title)
  body.append('description', form.value.description)
  body.append('seriesId', String(form.value.seriesId))

  status.value = 'loading'
  try {
    // Le serveur renvoie la photo créée : son id, son titre, l'URL du fichier .webp et son statut
    lastPicture.value = await $fetch<SavedPicture>('/api/pictures', { method: 'POST', body })
    status.value = 'success'
    // On vide le formulaire, y compris l'input de fichier (sa valeur ne peut être que remise à zéro)
    form.value = emptyForm()
    file.value = null
    if (fileInput.value) fileInput.value.value = ''
  } catch (error) {
    // Le serveur renvoie un message précis (400, 409, 413, 415, 500) : on l'affiche tel quel
    const data = (error as { data?: { message?: string } }).data
    serverMessage.value = data?.message ?? 'Une erreur est survenue lors de l\'envoi. Veuillez réessayer.'
    status.value = 'error'
  }
}
</script>

<style scoped>
/* ── Galerie ────────────────────────────────────────────── */
.photo-gallery {
  max-width: 900px;
}

.photo-gallery__head {
  margin-bottom: 1.25rem;
}

.photo-gallery__title {
  font-family: var(--font-body);
  font-size: 0.7rem;
  font-weight: 500;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: #6b6560;
}

.photo-gallery__divider {
  border: none;
  border-top: 1px solid var(--color-border, #e8e8e8);
  margin: 0 0 2rem;
}

/* ── Zone de choix du fichier ───────────────────────────── */
.photo-gallery__drop {
  position: relative;
  aspect-ratio: 4 / 3;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  padding: 0 1rem;
  background-color: #f5f2f0;
  border: 1px dashed #d9d5d0;
  color: #6b6560;
  text-align: center;
  cursor: pointer;
  transition: background-color 0.2s, border-color 0.2s;
}

.photo-gallery__drop:hover {
  background-color: #efece9;
  border-color: #b8b2ab;
}

.photo-gallery__drop:focus-within {
  outline: 2px solid var(--color-text, #0d0d0d);
  outline-offset: 2px;
}

.photo-gallery__drop--error {
  border-color: #c0392b;
}

.photo-gallery__input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}

.photo-gallery__plus {
  font-size: 1.75rem;
  font-weight: 300;
  line-height: 1;
}

.photo-gallery__preview {
  max-width: 100%;
  max-height: 70%;
  object-fit: contain;
}

.photo-gallery__drop-label {
  font-size: 0.78rem;
  letter-spacing: 0.04em;
  overflow-wrap: anywhere;
}

/* ── Formulaire d'ajout ─────────────────────────────────── */
.photo-form {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.5rem;
}

@media (min-width: 768px) {
  .photo-form {
    grid-template-columns: 260px 1fr;
    align-items: start;
  }
}

.photo-form__title {
  grid-column: 1 / -1;
  font-family: var(--font-display);
  font-size: 1.5rem;
  font-weight: 400;
}

.photo-form__group {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-bottom: 1.25rem;
}

.photo-form__label {
  font-size: 0.85rem;
  letter-spacing: 0.05em;
  color: #333;
}

.photo-form__required,
.photo-form__error {
  color: #c0392b;
}

.photo-form__input {
  width: 100%;
  padding: 0.85rem 1rem;
  border: 1px solid #ddd;
  border-radius: 0;
  background: #fafafa;
  font: inherit;
  font-size: 0.95rem;
  color: #111;
  box-sizing: border-box;
}

.photo-form__input:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
  background: #fff;
}

.photo-form__input--error {
  border-color: #c0392b;
}

.photo-form__textarea {
  resize: vertical;
  min-height: 120px;
  line-height: 1.6;
}

.photo-form__hint,
.photo-form__note {
  font-size: 0.75rem;
  color: #6b6560;
}

.photo-form__error {
  font-size: 0.8rem;
}

.photo-form__actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}

.photo-form__submit {
  padding: 0.9rem 2rem;
  border: none;
  background: #121212;
  color: #fff;
  font: inherit;
  font-size: 0.78rem;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  cursor: pointer;
  transition: opacity 0.2s;
}

.photo-form__submit:hover:not(:disabled) {
  opacity: 0.85;
}

.photo-form__submit:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* ── Retour après l'envoi ───────────────────────────────── */
.photo-form__feedback {
  margin-top: 1.25rem;
  padding: 1rem 1.25rem;
  font-size: 0.9rem;
  line-height: 1.6;
}

.photo-form__feedback--success {
  background: #f0faf4;
  border: 1px solid #a8d5b5;
  color: #2d6a45;
}

.photo-form__feedback--error {
  background: #fdf3f3;
  border: 1px solid #e8b4b4;
  color: #8b2020;
}

/* ── Dernière photo enregistrée ─────────────────────────── */
.photo-saved {
  margin-top: 3rem;
  padding-top: 2rem;
  border-top: 1px solid var(--color-border, #e8e8e8);
}

.photo-saved__figure {
  margin: 1.5rem 0 0;
}

.photo-saved__img {
  display: block;
  max-width: 100%;
  max-height: 400px;
  object-fit: contain;
  background-color: #f5f2f0;
}

.photo-saved__caption {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-top: 0.75rem;
  font-size: 0.9rem;
  color: #333;
}

.photo-saved__status {
  padding: 0.2rem 0.6rem;
  border: 1px solid #d9d5d0;
  font-size: 0.7rem;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #6b6560;
}
</style>