import React, { useState, useRef } from 'react';
import {
  isConfigured,
  startSpeechToText,
  textToSpeech,
  translateText,
  getVoiceLanguage,
  sttLanguages,
  ttsVoices,
} from './speechService';

function App() {
  // STT State
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [sttLanguage, setSttLanguage] = useState(
    import.meta.env.VITE_DEFAULT_LANGUAGE || 'en-US'
  );
  const recognizerRef = useRef(null);

  // TTS State
  const [ttsText, setTtsText] = useState('Hello! Welcome to Azure Speech Playground. This is a test of the text-to-speech functionality.');
  const [selectedVoice, setSelectedVoice] = useState('en-US-JennyNeural');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [translatedText, setTranslatedText] = useState('');
  const [enableTranslation, setEnableTranslation] = useState(true);
  const synthesizerRef = useRef(null);

  // Status messages
  const [sttStatus, setSttStatus] = useState(null);
  const [ttsStatus, setTtsStatus] = useState(null);

  const configured = isConfigured();

  // Speech to Text handlers
  const handleStartRecording = () => {
    if (!configured) {
      setSttStatus({ type: 'error', message: 'Please configure your Azure Speech Service credentials in the .env file.' });
      return;
    }

    setTranscript('');
    setInterimTranscript('');
    setSttStatus(null);

    try {
      recognizerRef.current = startSpeechToText(
        sttLanguage,
        (interim) => setInterimTranscript(interim),
        (final) => {
          setTranscript((prev) => (prev ? prev + ' ' + final : final));
          setInterimTranscript('');
        },
        (error) => {
          setSttStatus({ type: 'error', message: error });
          setIsRecording(false);
        }
      );
      setIsRecording(true);
      setSttStatus({ type: 'info', message: 'Listening... Speak into your microphone.' });
    } catch (err) {
      setSttStatus({ type: 'error', message: err.message });
    }
  };

  const handleStopRecording = async () => {
    if (recognizerRef.current) {
      try {
        await recognizerRef.current.stop();
        recognizerRef.current = null;
        setIsRecording(false);
        setSttStatus({ type: 'success', message: 'Recording stopped.' });
      } catch (err) {
        setSttStatus({ type: 'error', message: `Error stopping: ${err}` });
      }
    }
  };

  const handleClearTranscript = () => {
    setTranscript('');
    setInterimTranscript('');
    setSttStatus(null);
  };

  // Text to Speech handlers
  const handleSpeak = async () => {
    if (!configured) {
      setTtsStatus({ type: 'error', message: 'Please configure your Azure Speech Service credentials in the .env file.' });
      return;
    }

    if (!ttsText.trim()) {
      setTtsStatus({ type: 'error', message: 'Please enter some text to speak.' });
      return;
    }

    setTtsStatus(null);
    setTranslatedText('');

    try {
      let textToSpeak = ttsText;
      const targetLang = getVoiceLanguage(selectedVoice);

      // Translate if the selected voice is not English and translation is enabled
      if (enableTranslation && targetLang !== 'en') {
        setIsTranslating(true);
        setTtsStatus({ type: 'info', message: `Translating to ${targetLang}...` });
        
        try {
          textToSpeak = await translateText(ttsText, 'en', targetLang);
          setTranslatedText(textToSpeak);
          setTtsStatus({ type: 'info', message: 'Translation complete. Speaking...' });
        } catch (translationError) {
          setTtsStatus({ type: 'error', message: `Translation failed: ${translationError.message}` });
          setIsTranslating(false);
          return;
        }
        setIsTranslating(false);
      }

      synthesizerRef.current = textToSpeech(
        textToSpeak,
        selectedVoice,
        () => {
          setIsSpeaking(true);
          setTtsStatus({ type: 'info', message: 'Speaking...' });
        },
        () => {
          setIsSpeaking(false);
          setTtsStatus({ type: 'success', message: 'Finished speaking.' });
        },
        (error) => {
          setIsSpeaking(false);
          setTtsStatus({ type: 'error', message: error });
        }
      );
    } catch (err) {
      setTtsStatus({ type: 'error', message: err.message });
    }
  };

  const handleStopSpeaking = () => {
    if (synthesizerRef.current) {
      synthesizerRef.current.stop();
      synthesizerRef.current = null;
      setIsSpeaking(false);
      setTtsStatus({ type: 'info', message: 'Stopped speaking.' });
    }
  };

  return (
    <div className="container">
      <h1>🎤 Azure Speech Playground</h1>

      {!configured && (
        <div className="config-warning">
          <strong>⚠️ Configuration Required:</strong> Please update your <code>.env</code> file with your Azure Speech Service credentials.
          <br />
          Set <code>VITE_AZURE_SPEECH_KEY</code> and <code>VITE_AZURE_SPEECH_REGION</code> to get started.
        </div>
      )}

      {/* Speech to Text Section */}
      <div className="card">
        <h2>
          <span className="icon">🎙️</span>
          Speech to Text (STT)
        </h2>

        <div className="stt-controls">
          <select
            className="language-select"
            value={sttLanguage}
            onChange={(e) => setSttLanguage(e.target.value)}
            disabled={isRecording}
          >
            {sttLanguages.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.name}
              </option>
            ))}
          </select>

          {!isRecording ? (
            <button
              className="btn btn-primary"
              onClick={handleStartRecording}
              disabled={!configured}
            >
              🎤 Start Recording
            </button>
          ) : (
            <button className="btn btn-danger" onClick={handleStopRecording}>
              ⏹️ Stop Recording
            </button>
          )}

          <button
            className="btn btn-secondary"
            onClick={handleClearTranscript}
            disabled={isRecording || (!transcript && !interimTranscript)}
          >
            🗑️ Clear
          </button>

          {isRecording && (
            <div className="recording-indicator">
              <span className="recording-dot"></span>
              Recording...
            </div>
          )}
        </div>

        <div className={`transcript-box ${!transcript && !interimTranscript ? 'empty' : ''}`}>
          {transcript || interimTranscript ? (
            <>
              {transcript}
              {interimTranscript && (
                <span style={{ color: '#999' }}> {interimTranscript}</span>
              )}
            </>
          ) : (
            'Your transcribed text will appear here...'
          )}
        </div>

        {sttStatus && (
          <div className={`status ${sttStatus.type}`}>{sttStatus.message}</div>
        )}
      </div>

      {/* Text to Speech Section */}
      <div className="card">
        <h2>
          <span className="icon">🔊</span>
          Text to Speech (TTS) with Translation
        </h2>

        <div className="input-label">Enter English text:</div>
        <textarea
          className="tts-input"
          value={ttsText}
          onChange={(e) => {
            setTtsText(e.target.value);
            setTranslatedText(''); // Clear translation when text changes
          }}
          placeholder="Enter English text to translate and convert to speech..."
          disabled={isSpeaking || isTranslating}
        />

        <div className="tts-controls">
          <select
            className="voice-select"
            value={selectedVoice}
            onChange={(e) => {
              setSelectedVoice(e.target.value);
              setTranslatedText(''); // Clear translation when voice changes
            }}
            disabled={isSpeaking || isTranslating}
          >
            {ttsVoices.map((voice) => (
              <option key={voice.name} value={voice.name}>
                {voice.label}
              </option>
            ))}
          </select>

          <label className="translation-toggle">
            <input
              type="checkbox"
              checked={enableTranslation}
              onChange={(e) => setEnableTranslation(e.target.checked)}
              disabled={isSpeaking || isTranslating}
            />
            <span>🌐 Auto-translate to voice language</span>
          </label>

          {!isSpeaking && !isTranslating ? (
            <button
              className="btn btn-primary"
              onClick={handleSpeak}
              disabled={!configured || !ttsText.trim()}
            >
              🔊 {enableTranslation && getVoiceLanguage(selectedVoice) !== 'en' ? 'Translate & Speak' : 'Speak'}
            </button>
          ) : isTranslating ? (
            <button className="btn btn-secondary" disabled>
              🔄 Translating...
            </button>
          ) : (
            <button className="btn btn-danger" onClick={handleStopSpeaking}>
              ⏹️ Stop
            </button>
          )}
        </div>

        {translatedText && (
          <div className="translated-text-box">
            <div className="translated-label">🌐 Translated text ({getVoiceLanguage(selectedVoice)}):</div>
            <div className="translated-content">{translatedText}</div>
          </div>
        )}

        {ttsStatus && (
          <div className={`status ${ttsStatus.type}`}>{ttsStatus.message}</div>
        )}
      </div>

      <div className="footer">
        <p>
          Powered by{' '}
          <a
            href="https://azure.microsoft.com/services/cognitive-services/speech-services/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Azure Cognitive Services - Speech Service
          </a>
        </p>
      </div>
    </div>
  );
}

export default App;
