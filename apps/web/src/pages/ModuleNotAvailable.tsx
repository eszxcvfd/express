import React from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { AlertCircle, ChevronLeft } from 'lucide-react'

const ModuleNotAvailable: React.FC = () => {
  const { t } = useTranslation()
  const navigate = useNavigate()

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-6">
      <div className="bg-amber-50 p-6 rounded-full mb-6">
        <AlertCircle size={64} className="text-amber-500" />
      </div>
      <h2 className="text-2xl font-bold text-slate-900 mb-2">
        {t('comingSoon')}
      </h2>
      <p className="text-slate-600 max-w-md mb-8">
        Chức năng này hiện đang được phát triển và chưa sẵn sàng để sử dụng. 
        Vui lòng quay lại sau.
      </p>
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 px-6 py-2.5 bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors font-medium shadow-sm"
      >
        <ChevronLeft size={20} />
        Quay lại
      </button>
    </div>
  )
}

export default ModuleNotAvailable
