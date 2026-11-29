import React, { useState, useEffect } from 'react'
import axios from 'axios'

export default function Upload() {
  const [user] = useState(() => JSON.parse(localStorage.getItem('user') || 'null'))
  const [documents, setDocuments] = useState([])
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [activeTab, setActiveTab] = useState('syllabus')
  const [file, setFile] = useState(null)
  const [message, setMessage] = useState(null)

  useEffect(() => {
    fetchDocuments()
  }, [])

  const fetchDocuments = async () => {
    if (!user) return
    try {
      const res = await axios.get(`/api/documents/${user.id}`)
      setDocuments(res.data.documents)
    } catch (err) {
      console.error('Failed to fetch documents:', err)
    }
  }

  const handleFileChange = (e) => {
    const f = e.target.files[0]
    if (f) {
      if (f.type !== 'application/pdf' && f.type !== 'text/plain') {
        setMessage({ type: 'error', text: 'Only PDF and text files are allowed.' })
        return
      }
      if (f.size > 10 * 1024 * 1024) {
        setMessage({ type: 'error', text: 'File size must be less than 10MB.' })
        return
      }
      setFile(f)
      setMessage(null)
    }
  }

  const handleUpload = async () => {
    if (!file || !user) return

    setUploading(true)
    setMessage(null)

    const formData = new FormData()
    formData.append('user_id', user.id)
    formData.append('doc_type', activeTab)
    formData.append('file', file)

    try {
      const res = await axios.post('/api/documents', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })

      if (res.data.success) {
        setMessage({ type: 'success', text: `${file.name} uploaded successfully! ${res.data.chunks_processed} chunks processed.` })
        setFile(null)
        fetchDocuments()
      }
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.detail || 'Upload failed. Please try again.' })
    } finally {
      setUploading(false)
    }
  }

  const handleDelete = async (docId) => {
    // Note: Delete endpoint would need to be implemented in backend
    console.log('Delete document:', docId)
  }

  const tabs = [
    { id: 'syllabus', label: 'Syllabus', icon: '📋', desc: 'Course outline, topic list' },
    { id: 'notes', label: 'Study Notes', icon: '📝', desc: 'Textbook chapters, lecture notes' },
    { id: 'past_paper', label: 'Past Papers', icon: '📄', desc: 'Previous exam questions' }
  ]

  const getDocTypeLabel = (type) => {
    const tab = tabs.find(t => t.id === type)
    return tab ? tab.label : type
  }

  const getDocTypeColor = (type) => {
    if (type === 'syllabus') return 'primary'
    if (type === 'notes') return 'secondary'
    return 'weak'
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-800">Upload Study Materials</h1>
        <p className="text-gray-500 mt-1">
          Upload your syllabus, study notes, and past papers to build your personalized diagnostic profile.
        </p>
      </div>

      {/* Upload Form */}
      <div className="card p-6 animate-fade-in">
        {/* Tab Selection */}
        <div className="mb-6">
          <div className="flex gap-2 overflow-x-auto pb-2">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id)
                  setFile(null)
                  setMessage(null)
                }}
                className={`flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-medium transition-all whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-gradient-to-r from-primary-500 to-secondary-500 text-white shadow-lg'
                    : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                <span className="text-lg">{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
          <p className="text-sm text-gray-500 mt-2">{tabs.find(t => t.id === activeTab)?.desc}</p>
        </div>

        {/* File Upload Area */}
        <div className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors ${
          file ? 'border-primary-300 bg-primary-50' : 'border-gray-200 hover:border-primary-300'
        }`}>
          {file ? (
            <div className="flex items-center justify-center gap-4">
              <div className="p-3 bg-white rounded-lg border border-gray-200">
                <svg className="w-8 h-8 text-primary-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
              </div>
              <div className="text-left">
                <p className="font-medium text-gray-800">{file.name}</p>
                <p className="text-sm text-gray-500">{(file.size / 1024).toFixed(1)} KB • {file.type === 'application/pdf' ? 'PDF' : 'Text'}</p>
              </div>
              <button
                onClick={() => { setFile(null); setMessage(null); }}
                className="p-2 text-gray-400 hover:text-weak-500 transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          ) : (
            <div>
              <svg className="w-12 h-12 mx-auto text-gray-300 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
              <p className="text-gray-600 mb-1">Drag & drop a PDF or text file here, or click to browse</p>
              <p className="text-sm text-gray-400">Max size: 10MB</p>
              <input
                type="file"
                accept=".pdf,.txt"
                onChange={handleFileChange}
                className="hidden"
                id="file-upload"
              />
              <label htmlFor="file-upload" className="btn btn-primary mt-4 inline-block">
                Choose File
              </label>
            </div>
          )}
        </div>

        {/* Upload Button */}
        {file && (
          <div className="mt-4 flex justify-center">
            <button
              onClick={handleUpload}
              disabled={uploading}
              className="btn btn-primary px-12"
            >
              {uploading ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Processing...
                </span>
              ) : (
                `Upload ${activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}`
              )}
            </button>
          </div>
        )}

        {/* Message */}
        {message && (
          <div className={`mt-4 p-4 rounded-lg ${message.type === 'success' ? 'bg-strong-100 text-strong-700' : 'bg-weak-100 text-weak-700'}`}>
            {message.text}
          </div>
        )}
      </div>

      {/* Uploaded Documents */}
      <div className="card animate-fade-in">
        <div className="p-6 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-800">Uploaded Materials</h2>
        </div>
        <div className="divide-y divide-gray-100">
          {documents.length === 0 ? (
            <div className="p-12 text-center text-gray-400">
              <svg className="w-12 h-12 mx-auto mb-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
              <p>No documents uploaded yet</p>
              <p className="text-sm mt-1">Upload your syllabus, notes, or past papers to get started</p>
            </div>
          ) : (
            documents.map((doc) => (
              <div key={doc.id} className="p-6 flex items-center justify-between hover:bg-gray-50">
                <div className="flex items-center gap-4">
                  <div className={`p-3 rounded-xl ${getDocTypeColor(doc.doc_type)}`}>
                    <span className="text-xl">
                      {doc.doc_type === 'syllabus' ? '📋' : doc.doc_type === 'notes' ? '📝' : '📄'}
                    </span>
                  </div>
                  <div>
                    <p className="font-medium text-gray-800">{doc.filename}</p>
                    <p className="text-sm text-gray-500 flex items-center gap-2">
                      <span className={`badge badge-${doc.doc_type === 'syllabus' ? 'primary' : doc.doc_type === 'notes' ? 'secondary' : 'weak'}`}>
                        {getDocTypeLabel(doc.doc_type)}
                      </span>
                      <span>•</span>
                      <span>{new Date(doc.upload_date).toLocaleDateString()}</span>
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => handleDelete(doc.id)}
                  className="p-2 text-gray-400 hover:text-weak-500 hover:bg-weak-50 rounded-lg transition-colors"
                  title="Delete"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Instructions */}
      <div className="card p-6 animate-fade-in bg-gradient-to-r from-primary-50 to-secondary-50">
        <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
          <span className="text-xl">💡</span>
          How to get the best results
        </h3>
        <ul className="space-y-2 text-gray-600">
          <li className="flex items-start gap-2">{"<span>1.</span>"} <strong>Upload Syllabus first:</strong> This creates the topic map for the entire course.</li>
          <li className="flex items-start gap-2">{"<span>2.</span>"} <strong>Add Study Notes:</strong> Textbook chapters, lecture notes, or any reference material.</li>
          <li className="flex items-start gap-2">{"<span>3.</span>"} <strong>Upload Past Papers:</strong> Previous exam questions help calculate topic weightage.</li>
          <li className="flex items-start gap-2">{"<span>4.</span>"} <strong>Take Quizzes:</strong> The app will generate diagnostic questions from your materials.</li>
          <li className="flex items-start gap-2">{"<span>5.</span>"} <strong>Get Your Gap Report:</strong> See exactly what you know and what needs work.</li>
        </ul>
      </div>
    </div>
  )
}