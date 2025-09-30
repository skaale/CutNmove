import { computed, reactive } from 'vue'

export interface VideoClip {
  id: string
  name: string
  url: string
  startTime: number
  endTime: number
  originalDuration: number
  trimStart: number
  trimEnd: number
  trackId: string // Which track this clip belongs to
  // Enhanced metadata
  fps?: number
  width?: number
  height?: number
  codec?: string
  bitrate?: number
  thumbnailUrl?: string
  waveformData?: number[] // For audio waveform visualization
  // Visual properties
  color?: string // Custom color for the clip
  muted?: boolean
  volume?: number
}

export interface Track {
  id: string
  name: string
  type: 'video' | 'audio' | 'effects'
  height: number
  visible: boolean
  locked: boolean
  muted?: boolean
  solo?: boolean
  volume?: number
  color?: string
}

export interface Transition {
  id: string
  type: 'fade-to-black' | 'dip-to-white' | 'dip-to-black'
  time: number
  duration: number
  clipIndex?: number
}

export interface VideoEditorState {
  clips: VideoClip[]
  tracks: Track[]
  transitions: Transition[]
  currentTime: number
  totalDuration: number
  selectedClipIndex: number | null
  selectedTrackId: string | null
  isPlaying: boolean
  playbackRate: number
  volume: number
  // Timeline settings
  snapToGrid: boolean
  gridSize: number // pixels per second
}

export function useVideoEditor() {
  const state = reactive<VideoEditorState>({
    clips: [],
    tracks: [
      // Video tracks (V1, V2, V3 from top to bottom)
      {
        id: 'video-1',
        name: 'V1',
        type: 'video',
        height: 50,
        visible: true,
        locked: false,
        color: '#2a9d8f'
      },
      {
        id: 'video-2',
        name: 'V2',
        type: 'video',
        height: 50,
        visible: true,
        locked: false,
        color: '#2a9d8f'
      },
      {
        id: 'video-3',
        name: 'V3',
        type: 'video',
        height: 50,
        visible: true,
        locked: false,
        color: '#2a9d8f'
      },
      // Audio tracks (A1, A2, A3 from top to bottom)
      {
        id: 'audio-1',
        name: 'A1',
        type: 'audio',
        height: 40,
        visible: true,
        locked: false,
        muted: false,
        solo: false,
        volume: 1,
        color: '#2a9d8f'
      },
      {
        id: 'audio-2',
        name: 'A2',
        type: 'audio',
        height: 40,
        visible: true,
        locked: false,
        muted: false,
        solo: false,
        volume: 1,
        color: '#2a9d8f'
      },
      {
        id: 'audio-3',
        name: 'A3',
        type: 'audio',
        height: 40,
        visible: true,
        locked: false,
        muted: false,
        solo: false,
        volume: 1,
        color: '#2a9d8f'
      }
    ],
    transitions: [],
    currentTime: 0,
    totalDuration: 0,
    selectedClipIndex: null,
    selectedTrackId: null,
    isPlaying: false,
    playbackRate: 1,
    volume: 1,
    snapToGrid: true,
    gridSize: 10 // 10 pixels per second
  })

  const selectedClip = computed(() => {
    if (state.selectedClipIndex === null || state.selectedClipIndex >= state.clips.length) return null
    return state.clips[state.selectedClipIndex]
  })

  const extractVideoMetadata = (file: File): Promise<Partial<VideoClip>> => {
    return new Promise((resolve) => {
      const video = document.createElement('video')
      video.preload = 'metadata'
      console.log('Extracting metadata for file:', file.name, 'size:', file.size, 'type:', file.type)

      video.onloadedmetadata = () => {
        console.log('Video metadata loaded:', {
          width: video.videoWidth,
          height: video.videoHeight,
          duration: video.duration,
          videoWidth: video.videoWidth,
          videoHeight: video.videoHeight
        })
        URL.revokeObjectURL(video.src)

        const metadata: Partial<VideoClip> = {
          fps: 30, // Default fallback, could be extracted from video
          width: video.videoWidth,
          height: video.videoHeight,
          originalDuration: video.duration,
          endTime: video.duration
        }

        resolve(metadata)
      }

      video.onerror = (e) => {
        console.error('Error loading video metadata:', e)
        URL.revokeObjectURL(video.src)
        resolve({
          fps: 30,
          width: 1920,
          height: 1080,
          originalDuration: 0,
          endTime: 0
        })
      }

      video.src = URL.createObjectURL(file)
    })
  }


  // Generate thumbnail for video clips
  const generateThumbnail = async (clip: VideoClip): Promise<string> => {
    return new Promise((resolve) => {
      const video = document.createElement('video')
      video.src = clip.url
      video.currentTime = 1 // Seek to 1 second for thumbnail

      video.onloadeddata = () => {
        const canvas = document.createElement('canvas')
        canvas.width = 160
        canvas.height = 90

        const ctx = canvas.getContext('2d')!
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

        resolve(canvas.toDataURL('image/jpeg', 0.8))
      }

      video.onerror = () => {
        resolve('') // Return empty string on error
      }
    })
  }

  const addVideoClip = async (file: File, targetTrackId?: string) => {
    console.log('Adding video clip:', file.name, 'type:', file.type)
    const url = URL.createObjectURL(file)
    const metadata = await extractVideoMetadata(file)
    console.log('Metadata extracted:', metadata)

    // Determine which track to assign the clip to
    let trackId = targetTrackId
    if (!trackId) {
      // Auto-assign based on file type
      const isAudio = file.type.startsWith('audio/')
      trackId = isAudio ? 'audio-1' : 'video-1'
    }

    const track = state.tracks.find(t => t.id === trackId)
    if (!track) {
      trackId = 'video-1' // fallback
    }

    console.log('Using track:', trackId, 'track found:', !!track)

    const newClip: VideoClip = {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      name: file.name,
      url,
      startTime: 0,
      endTime: metadata.endTime || 0,
      originalDuration: metadata.originalDuration || 0,
      trimStart: 0,
      trimEnd: metadata.originalDuration || 0,
      trackId,
      fps: metadata.fps,
      width: metadata.width,
      height: metadata.height,
      color: track?.color
    }

    console.log('Created clip:', newClip)
    state.clips.push(newClip)
    console.log('Clips after adding:', state.clips.length)

    // Generate thumbnail for video clips
    if (track?.type === 'video') {
      generateThumbnail(newClip).then(thumbnail => {
        newClip.thumbnailUrl = thumbnail
      })
    }

    // Auto-arrange clips if there are multiple
    arrangeClips()

    return newClip.id
  }

  const addImageClip = async (file: File, targetTrackId?: string) => {
    const url = URL.createObjectURL(file)

    // Determine which track to assign the clip to
    let trackId = targetTrackId
    if (!trackId) {
      trackId = 'image-1' // Default image track
    }

    const track = state.tracks.find(t => t.id === trackId)
    if (!track) {
      trackId = 'video-1' // fallback to video track
    }

    // For images, we need to get dimensions
    const dimensions = await getImageDimensions(file)

    const newClip: VideoClip = {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      name: file.name,
      url,
      startTime: 0,
      endTime: 5, // Default 5 second duration for images
      originalDuration: 5,
      trimStart: 0,
      trimEnd: 5,
      trackId,
      fps: 30, // Default fps
      width: dimensions.width,
      height: dimensions.height,
      color: track?.color
    }

    state.clips.push(newClip)

    // Generate thumbnail for image clips
    generateImageThumbnail(newClip)

    // Auto-arrange clips if there are multiple
    arrangeClips()

    return newClip.id
  }

  const getImageDimensions = (file: File): Promise<{ width: number, height: number }> => {
    return new Promise((resolve) => {
      const img = new Image()
      img.onload = () => {
        resolve({ width: img.width, height: img.height })
      }
      img.onerror = () => {
        resolve({ width: 1920, height: 1080 }) // Default dimensions
      }
      img.src = URL.createObjectURL(file)
    })
  }

  const generateImageThumbnail = (clip: VideoClip) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = 160
      canvas.height = 90

      const ctx = canvas.getContext('2d')!
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

      clip.thumbnailUrl = canvas.toDataURL('image/jpeg', 0.8)
    }
    img.onerror = () => {
      // Use a placeholder if thumbnail generation fails
      clip.thumbnailUrl = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTYwIiBoZWlnaHQ9IjkwIiB2aWV3Qm94PSIwIDAgMTYwIDkwIiBmaWxsPSJub25lIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPgo8cmVjdCB3aWR0aD0iMTYwIiBoZWlnaHQ9IjkwIiBmaWxsPSIjMzc0MTUxIi8+Cjx0ZXh0IHg9IjgwIiB5PSI0NSIgZm9udC1mYW1pbHk9InNhbnMtc2VyaWYiIGZvbnQtc2l6ZT0iMTIiIGZpbGw9IiM5Q0E5QjQiIHRleHQtYW5jaG9yPSJtaWRkbGUiPkltYWdlPC90ZXh0Pgo8L3N2Zz4K'
    }
    img.src = clip.url
  }

  const updateClipMetadata = (clipId: string, duration: number): void => {
    const clip = state.clips.find((c: VideoClip) => c.id === clipId)
    if (clip) {
      clip.originalDuration = duration
      clip.trimEnd = duration
      clip.endTime = clip.startTime + duration
      arrangeClips()
    }
  }

  const arrangeClips = (): void => {
    console.log('Arranging clips, current clips:', state.clips.length)
    // Arrange clips within each track
    state.tracks.forEach(track => {
      const trackClips = state.clips.filter(clip => clip.trackId === track.id)
      if (trackClips.length === 0) return

      let currentTime = 0
      trackClips.forEach((clip: VideoClip, index: number) => {
        if (index === 0) {
          clip.startTime = 0
        } else {
          clip.startTime = currentTime
        }
        // Calculate duration: if trimEnd is in seconds, use it; otherwise use full duration
        const duration = clip.trimEnd > 0 ? (clip.trimEnd - clip.trimStart) : clip.originalDuration
        clip.endTime = clip.startTime + duration
        currentTime = clip.endTime
      })
    })

    // Update total duration
    let maxDuration = 0
    state.clips.forEach(clip => {
      maxDuration = Math.max(maxDuration, clip.endTime)
    })
    state.totalDuration = maxDuration
    console.log('Total duration after arrange:', state.totalDuration)
    console.log('Clips after arrange:', state.clips.map(c => ({ id: c.id, start: c.startTime, end: c.endTime, duration: c.originalDuration })))
  }

  const removeClip = (clipId: string): void => {
    const index = state.clips.findIndex((clip: VideoClip) => clip.id === clipId)
    if (index !== -1) {
      URL.revokeObjectURL(state.clips[index].url)
      state.clips.splice(index, 1)

      // Remove associated transitions
      state.transitions = state.transitions.filter((t: Transition) => t.clipIndex !== index)

      // Update indices for remaining transitions
      state.transitions.forEach((t: Transition) => {
        if (t.clipIndex !== undefined && t.clipIndex > index) {
          t.clipIndex--
        }
      })

      arrangeClips()

      if (state.selectedClipIndex === index) {
        state.selectedClipIndex = state.clips.length > 0 ? 0 : null
      } else if (state.selectedClipIndex !== null && state.selectedClipIndex > index) {
        state.selectedClipIndex--
      }
    }
  }

  // Track management functions
  const addTrack = (type: Track['type'], name?: string): string => {
    const trackId = `${type}-${Date.now()}`
    let trackName: string

    if (name) {
      trackName = name
    } else {
      // Follow the naming convention: V1, V2, V3 for video and A1, A2, A3 for audio
      const existingTracksOfType = state.tracks.filter(t => t.type === type)
      const nextNumber = existingTracksOfType.length + 1
      trackName = type === 'video' ? `V${nextNumber}` : `A${nextNumber}`
    }

    const newTrack: Track = {
      id: trackId,
      name: trackName,
      type,
      height: type === 'video' ? 50 : type === 'audio' ? 40 : 40,
      visible: true,
      locked: false,
      muted: type === 'audio' ? false : undefined,
      solo: type === 'audio' ? false : undefined,
      color: type === 'video' ? '#2a9d8f' : type === 'audio' ? '#2a9d8f' : '#f59e0b'
    }

    state.tracks.push(newTrack)
    return trackId
  }

  const removeTrack = (trackId: string): void => {
    const trackIndex = state.tracks.findIndex(track => track.id === trackId)
    if (trackIndex !== -1) {
      // Remove all clips on this track
      state.clips = state.clips.filter(clip => clip.trackId !== trackId)

      // Remove the track
      state.tracks.splice(trackIndex, 1)

      // Update selection
      if (state.selectedTrackId === trackId) {
        state.selectedTrackId = state.tracks.length > 0 ? state.tracks[0].id : null
      }
    }
  }

  const selectTrack = (trackId: string | null): void => {
    state.selectedTrackId = trackId
    if (trackId) {
      // Auto-select first clip on this track
      const trackClips = state.clips.filter(clip => clip.trackId === trackId)
      if (trackClips.length > 0) {
        const clipIndex = state.clips.findIndex(clip => clip.id === trackClips[0].id)
        state.selectedClipIndex = clipIndex
      }
    }
  }

  const selectClip = (index: number | null) => {
    state.selectedClipIndex = index
  }

  const duplicateClip = (clipId: string): string | null => {
    const originalClip = state.clips.find((clip: VideoClip) => clip.id === clipId)
    if (originalClip) {
      const newClip: VideoClip = {
        ...originalClip,
        id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
        startTime: originalClip.endTime,
        endTime: originalClip.endTime + (originalClip.endTime - originalClip.startTime)
      }
      state.clips.push(newClip)
      arrangeClips()
      return newClip.id
    }
    return null
  }

  const trimClip = (clipId: string, trimStart: number, trimEnd: number): void => {
    const clip = state.clips.find((c: VideoClip) => c.id === clipId)
    if (clip) {
      clip.trimStart = Math.max(0, trimStart)
      clip.trimEnd = Math.max(clip.trimStart, trimEnd)
      clip.endTime = clip.startTime + (clip.trimEnd - clip.trimStart)

      // Update total duration if this clip extends the timeline
      let maxDuration = 0
      state.clips.forEach(c => {
        maxDuration = Math.max(maxDuration, c.endTime)
      })
      state.totalDuration = maxDuration
    }
  }

  const moveClip = (clipId: string, newStartTime: number): void => {
    const clip = state.clips.find((c: VideoClip) => c.id === clipId)
    if (clip) {
      const duration = clip.endTime - clip.startTime
      clip.startTime = Math.max(0, newStartTime)
      clip.endTime = clip.startTime + duration

      // Update total duration if this clip extends the timeline
      let maxDuration = 0
      state.clips.forEach(c => {
        maxDuration = Math.max(maxDuration, c.endTime)
      })
      state.totalDuration = maxDuration
    }
  }

  const splitClip = (clipId: string, splitTime: number): { firstIndex: number, secondIndex: number } | null => {
    const clip = state.clips.find((c: VideoClip) => c.id === clipId)
    if (clip) {
      const splitPoint = clip.startTime + splitTime
      const firstClip: VideoClip = {
        ...clip,
        id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
        endTime: splitPoint,
        trimEnd: clip.trimStart + splitTime
      }

      const secondClip: VideoClip = {
        ...clip,
        id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
        startTime: splitPoint,
        trimStart: clip.trimStart + splitTime
      }

      console.log('Created split clips:', {
        originalClip: { id: clip.id, startTime: clip.startTime, endTime: clip.endTime, trackId: clip.trackId },
        firstClip: { id: firstClip.id, startTime: firstClip.startTime, endTime: firstClip.endTime, trackId: firstClip.trackId },
        secondClip: { id: secondClip.id, startTime: secondClip.startTime, endTime: secondClip.endTime, trackId: secondClip.trackId },
        splitPoint
      })

      const index = state.clips.findIndex((c: VideoClip) => c.id === clipId)
      state.clips.splice(index, 1, firstClip, secondClip)

      // Update total duration after split
      let maxDuration = 0
      state.clips.forEach(clip => {
        maxDuration = Math.max(maxDuration, clip.endTime)
      })
      state.totalDuration = maxDuration

      console.log('Split completed:', {
        originalIndex: index,
        newFirstIndex: index,
        newSecondIndex: index + 1,
        totalClips: state.clips.length,
        selectedClipIndex: state.selectedClipIndex,
        totalDuration: state.totalDuration,
        firstClipId: firstClip.id,
        secondClipId: secondClip.id,
        firstClipStart: firstClip.startTime,
        secondClipStart: secondClip.startTime
      })

      // Ensure selectedClipIndex is valid after split
      if (state.selectedClipIndex !== null && state.selectedClipIndex >= state.clips.length) {
        state.selectedClipIndex = Math.min(index, state.clips.length - 1)
      }

      return { firstIndex: index, secondIndex: index + 1 }
    }
    return null
  }

  const addTransition = (type: Transition['type'], time: number, duration: number = 1, clipIndex?: number): string => {
    const transition: Transition = {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      type,
      time,
      duration,
      clipIndex
    }
    state.transitions.push(transition)
    return transition.id
  }

  const removeTransition = (transitionId: string): void => {
    state.transitions = state.transitions.filter((t: Transition) => t.id !== transitionId)
  }

  const updateTransition = (transitionId: string, updates: Partial<Transition>): void => {
    const transition = state.transitions.find((t: Transition) => t.id === transitionId)
    if (transition) {
      Object.assign(transition, updates)
    }
  }

  const getClipAtTime = (time: number): VideoClip | null => {
    return state.clips.find((clip: VideoClip) =>
      time >= clip.startTime && time <= clip.endTime
    ) || null
  }

  const getTransitionsAtTime = (time: number): Transition[] => {
    return state.transitions.filter((transition: Transition) =>
      time >= transition.time && time <= transition.time + transition.duration
    )
  }

  return {
    state,
    selectedClip,
    addVideoClip,
    addImageClip,
    removeClip,
    selectClip,
    selectTrack,
    addTrack,
    removeTrack,
    duplicateClip,
    trimClip,
    moveClip,
    splitClip,
    addTransition,
    removeTransition,
    updateTransition,
    getClipAtTime,
    getTransitionsAtTime,
    arrangeClips,
    updateClipMetadata
  }
}

