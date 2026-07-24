document.addEventListener('DOMContentLoaded', () => {
    const dropzone = document.getElementById('vision-dropzone');
    const fileInput = document.getElementById('vision-file-input');
    const dropzoneLabel = document.getElementById('dropzone-label');
    const laser = document.getElementById('vision-laser');
    const submitBtn = document.getElementById('vision-submit-btn');
    
    const previewContainer = document.getElementById('vision-preview-container');
    const previewImage = document.getElementById('vision-preview-image');
    
    const weekInput = document.getElementById('vision-week');
    const remarksInput = document.getElementById('vision-remarks');
    const analysisScroll = document.getElementById('vision-analysis-scroll');

    let currentFile = null;
    let laserAnim = null;

    // --- DRAG & DROP LOGIC ---
    dropzone.addEventListener('click', () => fileInput.click());

    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(evt => {
        dropzone.addEventListener(evt, (e) => {
            e.preventDefault();
            e.stopPropagation();
        });
    });

    ['dragenter', 'dragover'].forEach(evt => {
        dropzone.addEventListener(evt, () => {
            dropzone.classList.add('drag-active');
        });
    });

    ['dragleave', 'drop'].forEach(evt => {
        dropzone.addEventListener(evt, () => {
            dropzone.classList.remove('drag-active');
        });
    });

    dropzone.addEventListener('drop', (e) => {
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            handleFile(e.dataTransfer.files[0]);
        }
    });

    fileInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files.length > 0) {
            handleFile(e.target.files[0]);
        }
    });

    function handleFile(file) {
        if (!file.type.startsWith('image/')) {
            alert('Please drop a valid image file (e.g., JPG, PNG).');
            return;
        }
        currentFile = file;
        dropzoneLabel.textContent = file.name;

        // Show preview immediately on the right side
        const reader = new FileReader();
        reader.onload = (e) => {
            previewImage.src = e.target.result;
            previewContainer.style.display = 'flex';
            
            gsap.fromTo(previewContainer, 
                { opacity: 0, scale: 0.95 },
                { opacity: 1, scale: 1, duration: 0.5, ease: 'power2.out' }
            );
        };
        reader.readAsDataURL(file);
    }

    // --- FORM SUBMISSION & API ROUTING ---
    submitBtn.addEventListener('click', async () => {
        if (!currentFile) {
            alert("Please upload an ultrasound image first.");
            return;
        }

        const weekVal = weekInput.value.trim() || "Unknown";
        const remarksVal = remarksInput.value.trim() || "No remarks provided.";

        // Prepare UI for processing (GSAP States)
        submitBtn.disabled = true;
        submitBtn.textContent = "ANALYZING...";
        
        // 1. Dropzone opacity state
        gsap.to(dropzone, { opacity: 0.4, duration: 0.4 });
        
        // 2. Clear old analysis if any
        gsap.to(analysisScroll, { opacity: 0, duration: 0.2 });

        // 3. Laser Scanner Animation
        gsap.set(laser, { opacity: 1, y: 0 });
        const dropzoneHeight = dropzone.getBoundingClientRect().height;
        laserAnim = gsap.to(laser, {
            y: dropzoneHeight - 2, // Scan to the bottom
            duration: 1.5,
            repeat: -1,
            yoyo: true,
            ease: "sine.inOut"
        });

        // Construct Multipart FormData Payload
        const formData = new FormData();
        formData.append('image', currentFile);
        formData.append('week', weekVal);
        formData.append('remarks', remarksVal);

        try {
            const response = await fetch('http://127.0.0.1:8002/api/v1/omni/analyze-ultrasound', {
                method: 'POST',
                body: formData
            });

            if (!response.ok) {
                throw new Error("Server responded with an error status: " + response.status);
            }

            const data = await response.json();
            const analysisHtml = data.analysis_html;

            // Stop animations
            laserAnim.kill();
            gsap.to(laser, { opacity: 0, duration: 0.3 });
            gsap.to(dropzone, { opacity: 1, duration: 0.4 });
            
            submitBtn.textContent = "PROCESS SCAN";
            submitBtn.disabled = false;

            // Inject the resulting structured topography
            analysisScroll.innerHTML = analysisHtml;

            // Smooth Morph Transition for Analysis Container
            gsap.fromTo(analysisScroll,
                { opacity: 0, y: 30, filter: "blur(4px)" },
                { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.6, ease: "power3.out" }
            );

        } catch (error) {
            console.error("Vision API Error:", error);
            
            // Cleanup on error
            if (laserAnim) laserAnim.kill();
            gsap.to(laser, { opacity: 0 });
            gsap.to(dropzone, { opacity: 1 });
            submitBtn.textContent = "PROCESS SCAN";
            submitBtn.disabled = false;

            analysisScroll.innerHTML = `<h3 class="swiss-subtitle" style="color: #d32f2f;">System Fault</h3><p>${error.message}</p>`;
            gsap.fromTo(analysisScroll,
                { opacity: 0, y: 10 },
                { opacity: 1, y: 0, duration: 0.4 }
            );
        }
    });

});
