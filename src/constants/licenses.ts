export interface ThirdPartyLicense {
  name: string
  version: string
  license: 'MIT' | 'ISC' | 'ISC / MIT' | 'BSD-2-Clause'
  copyright: string
  note?: string
  text: string
}

export const BSD_2_CLAUSE_LICENSE_TEXT = `Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.`

export const MIT_LICENSE_TEXT = `Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`

export const ISC_LICENSE_TEXT = `Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.`

export const APP_LICENSE: ThirdPartyLicense = {
  name: 'Oslo Semester Planner',
  version: '1.0.0',
  license: 'MIT',
  copyright: 'Copyright (c) 2026 bjoheimer',
  text: MIT_LICENSE_TEXT,
}

export const THIRD_PARTY_LICENSES: ThirdPartyLicense[] = [
  {
    name: 'react',
    version: '19.3.1',
    license: 'MIT',
    copyright: 'Copyright (c) Meta Platforms, Inc. and affiliates.',
    text: MIT_LICENSE_TEXT,
  },
  {
    name: 'react-dom',
    version: '19.3.1',
    license: 'MIT',
    copyright: 'Copyright (c) Meta Platforms, Inc. and affiliates.',
    text: MIT_LICENSE_TEXT,
  },
  {
    name: 'scheduler',
    version: '0.28.0',
    license: 'MIT',
    copyright: 'Copyright (c) Meta Platforms, Inc. and affiliates.',
    text: MIT_LICENSE_TEXT,
  },
  {
    name: 'tailwindcss',
    version: '4.3.5',
    license: 'MIT',
    copyright: 'Copyright (c) Tailwind Labs, Inc.',
    text: MIT_LICENSE_TEXT,
  },
  {
    name: 'lucide-react',
    version: '1.94.0',
    license: 'ISC / MIT',
    copyright:
      'Copyright (c) 2026 Lucide Icons and Contributors · Portions derived from Feather: Copyright (c) 2013-present Cole Bemis',
    note: 'Für aus Feather abgeleitete Icons gilt zusätzlich die nachfolgende MIT-Lizenz.',
    text: `${ISC_LICENSE_TEXT}\n\n---\n\nMIT License (Feather-derived icons):\n\n${MIT_LICENSE_TEXT}`,
  },
  {
    name: 'leaflet',
    version: '1.9.4',
    license: 'BSD-2-Clause',
    copyright: 'Copyright (c) 2010-2026, Vladimir Agafonkin. Copyright (c) 2010-2011, CloudMade.',
    note: 'Lazy-loaded ausschließlich nach explizitem Klick auf die OpenStreetMap-Kartenansicht (2-Klick-Lösung).',
    text: BSD_2_CLAUSE_LICENSE_TEXT,
  },
  {
    name: 'workbox (workbox-window, workbox-precaching, workbox-routing, workbox-core, workbox-strategies)',
    version: '7.4.1',
    license: 'MIT',
    copyright: 'Copyright 2018 Google LLC',
    note: 'Gebündelt über vite-plugin-pwa für den Offline-Service-Worker.',
    text: MIT_LICENSE_TEXT,
  },
]
