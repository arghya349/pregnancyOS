document.addEventListener("DOMContentLoaded", () => {
    gsap.to(".module-container", {
        opacity: 1,
        y: 0,
        filter: "blur(0px)",
        duration: 0.6,
        ease: "power4.out"
    });

    const oracleDropzone = document.getElementById("oracle-dropzone");
    const oracleFile = document.getElementById("oracle-file");
    const oracleUrl = document.getElementById("oracle-url");
    const btnOracleExecute = document.getElementById("btn-oracle-execute");
    const oracleStatus = document.getElementById("oracle-status");
    const oracleHazards = document.getElementById("oracle-hazards");
    
    let currentOracleFile = null;

    oracleDropzone.addEventListener("click", () => oracleFile.click());
    
    oracleFile.addEventListener("change", (e) => {
        if (e.target.files.length > 0) {
            currentOracleFile = e.target.files[0];
            oracleDropzone.querySelector("span").innerText = `STREAM READY: ${currentOracleFile.name.toUpperCase()}`;
            oracleUrl.value = ""; 
        }
    });

    btnOracleExecute.addEventListener("click", async () => {
        const urlValue = oracleUrl.value.trim();
        if (!urlValue && !currentOracleFile) {
            alert("Provide a Target URL Configuration or File Stream.");
            return;
        }

        const formData = new FormData();
        if (urlValue) formData.append("url", urlValue);
        if (currentOracleFile) formData.append("image", currentOracleFile);

        oracleStatus.innerText = "EXECUTING INTERROGATION...";
        oracleStatus.style.color = "var(--foreground)";
        oracleHazards.innerHTML = "";

        try {
            const res = await fetch("http://127.0.0.1:8002/api/v1/omni/interrogate-product", {
                method: "POST",
                body: formData
            });
            const data = await res.json();
            
            oracleStatus.innerText = data.status;
            if (data.status.includes("CRITICAL FAIL")) {
                oracleStatus.style.color = "var(--alert-red)";
            }

            if (data.hazards && Array.isArray(data.hazards)) {
                oracleHazards.innerHTML = data.hazards.map(h => `<li style="margin-bottom: 12px;">${h}</li>`).join('');
            }
        } catch (err) {
            oracleStatus.innerText = "ORACLE ENGINE FAILURE";
            console.error(err);
        }
    });
});
