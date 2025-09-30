# Video Editor - Vue.js & Tailwind CSS

A modern, web-based video editor built with Vue.js 3, TypeScript, and Tailwind CSS. This application provides a comprehensive video editing experience with timeline-based editing, multiple video clips support, and transition effects.

## Features

### Core Functionality
- **Multiple Video Clips**: Add, arrange, and manage multiple video files on a timeline
- **Timeline Editing**: Drag and drop video clips, trim start/end points with visual handles
- **Video Playback**: Play/pause controls with scrubbing through the timeline
- **Clip Management**: Move, duplicate, and remove video clips

### Advanced Features
- **Video Trimming**: Precisely trim video clips using start and end markers
- **Clip Splitting**: Split video clips at any point for more granular editing
- **Transition Effects**: Add professional transitions between clips:
  - Fade to Black
  - Dip to White
  - Dip to Black

### User Interface
- **Intuitive Timeline**: Visual timeline with drag-and-drop functionality
- **Responsive Design**: Works on desktop and mobile devices
- **Modern UI**: Clean, professional interface built with Tailwind CSS
- **Context Menus**: Right-click support for quick actions

## Technology Stack

- **Vue.js 3**: Reactive framework with Composition API
- **TypeScript**: Type-safe development
- **Vite**: Fast build tool and development server
- **Tailwind CSS**: Utility-first CSS framework
- **HTML5 Video API**: Native video playback and manipulation

## Getting Started

### Prerequisites
- Node.js (v16 or higher)
- npm or yarn package manager

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd video-editor
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

4. Open your browser and navigate to `http://localhost:3000`

### Building for Production

```bash
npm run build
```

## Usage Guide

### Adding Videos
1. Click the "Add Video" button in the toolbar
2. Select one or more video files from your computer
3. Videos will appear as clips on the timeline

### Editing Clips
- **Move**: Click and drag clips to reposition them on the timeline
- **Trim**: Use the yellow handles on clip edges to trim start/end points
- **Select**: Click on a clip to select it and preview in the video area

### Adding Transitions
1. Position the playhead where you want the transition
2. Click "Add Transition" button
3. Choose from available transition types:
   - Fade to Black
   - Dip to White
   - Dip to Black

### Playback Controls
- **Play/Pause**: Control video playback
- **Timeline Scrubbing**: Click and drag the red playhead to navigate through the timeline
- **Time Display**: Shows current time and total duration

## Project Structure

```
src/
├── components/          # Vue components
├── composables/         # Reusable composition functions
│   └── useVideoEditor.ts # Main video editor logic
├── App.vue             # Root component
├── main.ts             # Application entry point
└── style.css           # Global styles and Tailwind imports
```

## Key Components

### VideoEditor Composable
The core logic is encapsulated in the `useVideoEditor` composable, which provides:
- State management for clips, transitions, and playback
- Methods for adding, removing, and manipulating video clips
- Transition management
- Timeline calculations

### Main App Component
- Renders the toolbar, preview area, and timeline
- Handles user interactions and drag operations
- Manages video loading and playback

## Browser Compatibility

- Chrome 60+
- Firefox 55+
- Safari 12+
- Edge 79+

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Roadmap

- [ ] Video export functionality
- [ ] Audio track support
- [ ] Text overlay support
- [ ] Advanced transition effects
- [ ] Undo/Redo functionality
- [ ] Keyboard shortcuts
- [ ] Project save/load
