/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { render } from "preact";
import { useState } from "preact/hooks";
import { html } from "htm/preact";
// Fix: Use GoogleGenAI instead of the deprecated GoogleGenerativeAI.
import { GoogleGenAI, Type } from "@google/genai";

const App = () => {
    const [image, setImage] = useState(null);
    const [imagePreview, setImagePreview] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [analysisResult, setAnalysisResult] = useState(null);
    const [error, setError] = useState("");

    const toBase64 = (file) => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        // Fix: Cast reader.result to string to access the split method.
        reader.onload = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = error => reject(error);
    });

    const handleImageChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setImage(file);
            setImagePreview(URL.createObjectURL(file));
            setAnalysisResult(null);
            setError("");
        }
    };

    const handleAnalyze = async () => {
        if (!image) {
            setError("กรุณาอัปโหลดรูปภาพก่อน");
            return;
        }

        setIsLoading(true);
        setError("");
        setAnalysisResult(null);

        try {
            // Fix: Use GoogleGenAI instead of the deprecated GoogleGenerativeAI.
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
            const base64Image = await toBase64(image);

            const schema = {
                type: Type.OBJECT,
                properties: {
                    plantName: { type: Type.STRING, description: "ชื่อพืชที่ระบุจากภาพ (หากไม่แน่ใจให้ตอบ 'ไม่สามารถระบุชนิดพืชได้')" },
                    diseases: {
                        type: Type.ARRAY,
                        description: "รายการของโรคที่ตรวจพบ (อาจเป็น array ว่างหากไม่พบโรค)",
                        items: {
                            type: Type.OBJECT,
                            properties: {
                                diseaseName: { type: Type.STRING, description: "ชื่อโรค (ภาษาไทย)" },
                                confidence: { type: Type.INTEGER, description: "ความมั่นใจเป็นเปอร์เซ็นต์ (0-100)" },
                                description: { type: Type.STRING, description: "ลักษณะอาการของโรค" },
                                cause: { type: Type.STRING, description: "สาเหตุของโรค เช่น เชื้อรา, แบคทีเรีย" },
                                treatment: { type: Type.STRING, description: "วิธีการควบคุมและรักษา" },
                                boundingBox: {
                                    type: Type.OBJECT,
                                    description: "พิกัดของกรอบสี่เหลี่ยมรอบโรค (เป็นเปอร์เซ็นต์)",
                                    properties: {
                                        x: { type: Type.NUMBER, description: "ตำแหน่งแกน X จากซ้าย (เป็นเปอร์เซ็นต์)" },
                                        y: { type: Type.NUMBER, description: "ตำแหน่งแกน Y จากบน (เป็นเปอร์เซ็นต์)" },
                                        width: { type: Type.NUMBER, description: "ความกว้าง (เป็นเปอร์เซ็นต์)" },
                                        height: { type: Type.NUMBER, description: "ความสูง (เป็นเปอร์เซ็นต์)" },
                                    },
                                    required: ["x", "y", "width", "height"],
                                }
                            },
                            required: ["diseaseName", "confidence", "description", "cause", "treatment", "boundingBox"],
                        }
                    }
                },
                required: ["plantName", "diseases"],
            };

            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: {
                    parts: [
                        {
                            inlineData: {
                                mimeType: image.type,
                                data: base64Image,
                            },
                        },
                        {
                            text: `จากภาพใบไม้นี้ โปรดระบุชนิดของพืช (หากไม่สามารถระบุได้ให้ตอบว่า 'ไม่สามารถระบุชนิดพืชได้') และวิเคราะห์โรคที่มองเห็น สำหรับแต่ละโรคที่ตรวจพบ ให้ระบุชื่อโรค, ความมั่นใจ, ลักษณะอาการ, สาเหตุ, วิธีการควบคุม และตำแหน่งกรอบสี่เหลี่ยม (bounding box) ที่ครอบคลุมบริเวณที่เป็นโรค โดยระบุเป็นค่า x, y, width, height ในหน่วยเปอร์เซ็นต์ของขนาดภาพ. ตอบกลับในรูปแบบ JSON ตาม schema ที่กำหนด. หากไม่พบโรค ให้ส่งคืน array 'diseases' ที่ว่างเปล่า.`,
                        },
                    ],
                },
                config: {
                    responseMimeType: "application/json",
                    responseSchema: schema,
                },
            });
            
            const results = JSON.parse(response.text);
            setAnalysisResult(results);

        } catch (err) {
            console.error(err);
            setError("การวิเคราะห์รูปภาพล้มเหลว กรุณาลองใหม่อีกครั้ง");
        } finally {
            setIsLoading(false);
        }
    };
    
    return html`
        <div class="container">
            <header class="header">
                 <div class="logo"><span class="logo-text">L</span></div>
                <h1>สแกนโรคใบพืช</h1>
                 <p>อัปโหลดภาพใบพืชเพื่อวิเคราะห์โรค</p>
            </header>
            
            ${!analysisResult && html`
                <section class="upload-section">
                    <div class="image-preview-box">
                        ${imagePreview ? html`<img src="${imagePreview}" alt="Selected leaf" />` : html`
                            <div class="placeholder">
                                <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                                <p>ตัวอย่างรูปภาพ</p>
                            </div>
                        `}
                    </div>
                    <div class="upload-controls">
                        <label htmlFor="file-upload" class="file-label">
                            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                            อัปโหลดไฟล์
                        </label>
                        <input id="file-upload" type="file" class="file-input" accept="image/*" onChange=${handleImageChange} />
                        <p>${image ? image.name : 'ยังไม่ได้เลือกไฟล์'}</p>
                        <button class="analyze-btn" onClick=${handleAnalyze} disabled=${!image || isLoading}>
                            ${isLoading ? 'กำลังวิเคราะห์...' : 'คลิกเพื่อเริ่มการวิเคราะห์'}
                        </button>
                    </div>
                </section>
            `}

            ${isLoading && html`<div class="loader"></div>`}
            
            ${error && html`<div class="error-message">${error}</div>`}

            ${analysisResult && html`
                <div class="results-grid">
                    <div class="results-image-container">
                        <h2 class="plant-title">ผลการวิเคราะห์: ${analysisResult.plantName}</h2>
                        <img src=${imagePreview} alt="Analyzed leaf" />
                        ${analysisResult.diseases.map(result => {
                            const { x, y, width, height } = result.boundingBox;
                            return html`
                                <div class="bounding-box" style=${{ left: `${x}%`, top: `${y}%`, width: `${width}%`, height: `${height}%` }}>
                                    <div class="box-label">${result.diseaseName} ${result.confidence}%</div>
                                </div>
                            `;
                        })}
                    </div>
                    <div class="results-details">
                        ${analysisResult.diseases.length > 0 ? analysisResult.diseases.map(result => html`
                            <div class="result-card">
                                <h2>
                                    ${result.diseaseName}
                                    <span class="confidence-score">${result.confidence}%</span>
                                </h2>
                                <h3>ลักษณะอาการ</h3>
                                <p>${result.description}</p>
                                <h3>สาเหตุ</h3>
                                <p>${result.cause}</p>
                                <h3>วิธีการควบคุม</h3>
                                <p>${result.treatment}</p>
                            </div>
                        `) : html`
                            <div class="no-results">
                                <h2>ไม่พบโรค</h2>
                                <p>จากภาพ AI ระบุว่าเป็นใบของ <strong>${analysisResult.plantName}</strong> และไม่พบร่องรอยของโรคที่ชัดเจน ใบไม้ดูแข็งแรงดี</p>
                            </div>
                        `}
                        <button class="analyze-btn" onClick=${() => { setAnalysisResult(null); setImage(null); setImagePreview(''); }}>สแกนภาพอื่น</button>
                    </div>
                </div>
            `}
        </div>
    `;
};

render(html`<${App} />`, document.getElementById("root"));