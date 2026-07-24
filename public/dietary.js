document.addEventListener("DOMContentLoaded", () => {
    gsap.to(".module-container", {
        opacity: 1,
        y: 0,
        filter: "blur(0px)",
        duration: 0.6,
        ease: "power4.out"
    });

    const dietDropzone = document.getElementById("diet-dropzone");
    const dietFile = document.getElementById("diet-file");
    const dietLabel = document.getElementById("diet-dropzone-label");
    const laserSweep = document.getElementById("diet-laser");
    let laserAnim = null;
    
    dietDropzone.addEventListener("click", () => dietFile.click());
    
    dietFile.addEventListener("change", async (e) => {
        if (e.target.files.length === 0) return;
        
        dietLabel.innerText = "EXECUTING CLOUD OCR & LOCAL EVALUATION...";
        
        laserSweep.style.display = "block";
        laserAnim = gsap.fromTo(laserSweep, 
            { y: 0, opacity: 0.8 }, 
            { y: dietDropzone.offsetHeight - 2, opacity: 0.8, duration: 1.2, ease: "power1.inOut", yoyo: true, repeat: -1 }
        );
        
        const formData = new FormData();
        formData.append("image", e.target.files[0]);

        try {
            const res = await fetch("http://127.0.0.1:8002/api/v1/omni/validate-menu", {
                method: "POST",
                body: formData
            });
            const data = await res.json();
            
            if (laserAnim) laserAnim.kill();
            laserSweep.style.display = "none";
            dietLabel.innerText = "DROP MENU IMAGE ASSET HERE";
            
            const renderList = (items) => (items && items.length > 0) ? items.join("<br><br>") : "-";
            
            document.getElementById("diet-safe").innerHTML = renderList(data.safe);
            document.getElementById("diet-modify").innerHTML = renderList(data.modify);
            document.getElementById("diet-avoid").innerHTML = renderList(data.avoid);

        } catch (err) {
            if (laserAnim) laserAnim.kill();
            laserSweep.style.display = "none";
            dietLabel.innerText = "EXTRACTION FAILED. RETRY INGESTION.";
            console.error(err);
        }
    });
});
