import React, { useState, useEffect } from 'react';
import { AlertCircle, Download, BarChart3, Play, Info } from 'lucide-react';
import './App.css';

const API_BASE_URL = 'http://localhost:5000/api';

const parseExpression = (expression) => {
  if (typeof expression === 'number') return expression;
  if (typeof expression !== 'string') return NaN;
  if (expression === '') return NaN;
  let expr = expression.replace(/\^/g, '**');
  try {
    const result = Function(`"use strict"; return (${expr})`)();
    return Number(result);
  } catch (e) {
    return NaN;
  }
};

const LCGGenerator = () => {
  const [parameters, setParameters] = useState({
    modulus: '32767',
    multiplier: '8',
    increment: '8',
    seed: '64',
    count: '20'
  });

  const [computedValues, setComputedValues] = useState({});
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [presets, setPresets] = useState([]);
  const [serverStatus, setServerStatus] = useState('checking');

  useEffect(() => {
    checkServerHealth();
    fetchPresets();
  }, []);

  useEffect(() => {
    const computed = {};
    Object.keys(parameters).forEach(key => {
      if (parameters[key] !== '') {
        const parsed = parseExpression(parameters[key]);
        computed[key] = isNaN(parsed) ? 'Невірний вираз' : parsed;
      } else {
        computed[key] = '';
      }
    });
    setComputedValues(computed);
  }, [parameters]);

  const checkServerHealth = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/health`);
      if (response.ok) {
        setServerStatus('connected');
      } else {
        setServerStatus('error');
      }
    } catch (err) {
      setServerStatus('error');
      console.error('Server health check failed:', err);
    }
  };

  const fetchPresets = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/lcg/presets`);
      if (response.ok) {
        const data = await response.json();
        setPresets(data);
      }
    } catch (err) {
      console.error('Failed to fetch presets:', err);
    }
  };

  const handleInputChange = (field, value) => {
    setParameters(prev => ({
      ...prev,
      [field]: value
    }));
    if (error) setError('');
  };

  const applyPreset = (preset) => {
    setParameters({
      modulus: String(preset.modulus),
      multiplier: String(preset.multiplier),
      increment: String(preset.increment),
      seed: String(preset.seed),
      count: parameters.count
    });
    setError('');
    setResult(null);
  };

  const validateParameters = () => {
    const modulus = parseExpression(parameters.modulus);
    const multiplier = parseExpression(parameters.multiplier);
    const increment = parseExpression(parameters.increment);
    const seed = parseExpression(parameters.seed);
    const count = parseExpression(parameters.count);
    if (isNaN(modulus) || modulus <= 0) {
      return 'Модуль повинен бути числом більше 0';
    }
    if (isNaN(multiplier) || multiplier < 0) {
      return 'Множник не може бути від\'ємним';
    }
    if (isNaN(increment) || increment < 0) {
      return 'Приріст не може бути від\'ємним';
    }
    if (isNaN(seed) || seed < 0) {
      return 'Початкове значення не може бути від\'ємним';
    }
    if (isNaN(count) || count <= 0 || count > 100000) {
      return 'Кількість чисел повинна бути від 1 до 100000';
    }
    if (seed >= modulus) {
      return 'Початкове значення повинно бути менше модуля';
    }
    return null;
  };

  const generateSequence = async () => {
    const validationError = validateParameters();
    if (validationError) {
      setError(validationError);
      return;
    }
    setLoading(true);
    setError('');
    setResult(null);
    try {
      console.log('Sending request with parameters:', parameters);
      const response = await fetch(`${API_BASE_URL}/lcg/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(parameters),
      });
      const data = await response.json();
      if (response.ok) {
        setResult(data);
        console.log('Generated result:', data);
      } else {
        setError(data.error || 'Помилка генерації');
      }
    } catch (err) {
      console.error('Network error:', err);
      setError('Помилка з\'єднання з сервером. Перевірте, чи запущений backend на порту 5000.');
    } finally {
      setLoading(false);
    }
  };

  const downloadFile = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/lcg/generate-download`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          modulus: parseExpression(parameters.modulus),
          multiplier: parseExpression(parameters.multiplier),
          increment: parseExpression(parameters.increment),
          seed: parseExpression(parameters.seed)
        }),
      });

      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `lcg_results_${Date.now()}.txt`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
      } else {
        setError('Помилка завантаження файлу');
      }
    } catch (err) {
      setError('Помилка завантаження файлу');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-8 px-4">
      <div className="max-w-6xl mx-auto">
        <div className="bg-white rounded-xl shadow-lg p-8 mb-8 border border-gray-200">
          <div className="flex justify-center mb-6">
            <div className="text-center">
              <h1 className="text-3xl font-bold text-gray-900">
                Генератор псевдовипадкових чисел
              </h1>
              <p className="text-gray-600">
                Алгоритм лінійного порівняння (LCG)
              </p>
            </div>
          </div>
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-4 rounded-lg mb-6 border border-blue-200">
            <div className="flex items-center gap-2 mb-2">
              <Info className="w-5 h-5 text-blue-600" />
              <span className="font-semibold text-blue-900">Формула алгоритму:</span>
            </div>
            <p className="text-blue-800 font-mono">
              X<sub>n+1</sub> = (a × X<sub>n</sub> + c) mod m
            </p>
            <p className="text-sm text-blue-700 mt-2">
              де: m - модуль, a - множник, c - приріст, X<sub>0</sub> - початкове значення
            </p>
          </div>
          {presets.length > 0 && (
            <div className="mb-6">
              <h3 className="text-lg font-semibold mb-3 text-gray-800">Готові налаштування:</h3>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2">
                {presets.map((preset, index) => (
                  <button
                    key={index}
                    onClick={() => applyPreset(preset)}
                    className="px-3 py-2 bg-gray-100 hover:bg-blue-100 text-gray-700 hover:text-blue-800 rounded-lg transition-colors text-sm border border-gray-200 hover:border-blue-300"
                    title={`m=${preset.modulus}, a=${preset.multiplier}, c=${preset.increment}, X₀=${preset.seed}`}
                  >
                    {preset.name}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Модуль (m)
                <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={parameters.modulus}
                onChange={(e) => handleInputChange('modulus', e.target.value)}
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                placeholder="Наприклад: 2^15-1 або 32767"
              />
              {parameters.modulus !== '' && (
                <div className="text-xs text-gray-600 mt-1">
                  Обчислене значення: <span className="font-mono">{computedValues.modulus}</span>
                </div>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Множник (a)
                <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={parameters.multiplier}
                onChange={(e) => handleInputChange('multiplier', e.target.value)}
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                placeholder="Наприклад: 2^3 або 8"
              />
              {parameters.multiplier !== '' && (
                <div className="text-xs text-gray-600 mt-1">
                  Обчислене значення: <span className="font-mono">{computedValues.multiplier}</span>
                </div>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Приріст (c)
                <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={parameters.increment}
                onChange={(e) => handleInputChange('increment', e.target.value)}
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                placeholder="Наприклад: 4*2 або 8"
              />
              {parameters.increment !== '' && (
                <div className="text-xs text-gray-600 mt-1">
                  Обчислене значення: <span className="font-mono">{computedValues.increment}</span>
                </div>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Початкове значення (X₀)
                <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={parameters.seed}
                onChange={(e) => handleInputChange('seed', e.target.value)}
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                placeholder="Наприклад: 32*2 або 64"
              />
              {parameters.seed !== '' && (
                <div className="text-xs text-gray-600 mt-1">
                  Обчислене значення: <span className="font-mono">{computedValues.seed}</span>
                </div>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Кількість чисел для відображення
                <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={parameters.count}
                onChange={(e) => handleInputChange('count', e.target.value)}
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                placeholder="Від 1 до 100000"
              />
              {parameters.count !== '' && (
                <div className="text-xs text-gray-600 mt-1">
                  Обчислене значення: <span className="font-mono">{computedValues.count}</span>
                </div>
              )}
            </div>
            <div className="flex items-end">
              <button
                onClick={generateSequence}
                disabled={loading || serverStatus === 'error'}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white py-3 px-6 rounded-lg font-medium transition-colors flex items-center justify-center gap-2 shadow-md"
              >
                {loading ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Генерація...
                  </>
                ) : (
                  <>
                    <Play className="w-5 h-5" />
                    Згенерувати
                  </>
                )}
              </button>
            </div>
          </div>
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-red-600" />
                <span className="text-red-800 font-medium">Помилка:</span>
              </div>
              <p className="text-red-700 mt-1">{error}</p>
            </div>
          )}
        </div>
        {result && (
          <div className="space-y-6">
            <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-200">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                  Результати генерації
                </h2>
                {result && (
                  <button
                    onClick={downloadFile}
                    className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors shadow-md"
                  >
                    <Download className="w-4 h-4" />
                    Завантажити файл
                  </button>
                )}
              </div>
              <div className="grid md:grid-cols-3 gap-4 mb-6">
                <div className="bg-gradient-to-r from-blue-50 to-blue-100 p-4 rounded-lg border border-blue-200">
                  <h3 className="font-semibold text-blue-900 mb-2">Період</h3>
                  <p className="text-2xl font-bold text-blue-800">
                    {result.period.toLocaleString()}
                  </p>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-200">
              <h2 className="text-xl font-bold text-gray-900 mb-4">
                Згенерована послідовність (перші {result.sequence.length} чисел)
              </h2>
              <div className="bg-gradient-to-r from-gray-50 to-gray-100 p-4 rounded-lg border border-gray-200">
                <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-2 font-mono text-sm">
                  {result.sequence.map((num, index) => (
                    <div key={index} className="text-center p-2 bg-white rounded border border-gray-300 shadow-sm">
                      {num}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

function App() {
  return <LCGGenerator />;
}

export default App;