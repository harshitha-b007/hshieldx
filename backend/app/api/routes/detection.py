from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.api.deps import get_db
from app.db.models import Patient
from app.security_engine.fusion_engine import calculate_patient_fusion

router = APIRouter()

@router.get("/detection/patients")
def get_all_patients_detection(db: Session = Depends(get_db)):
    """
    Returns the fused detection result for all 30 patients.
    """
    patients = db.query(Patient).order_by(Patient.patient_id).all()
    results = []
    for p in patients:
        try:
            res = calculate_patient_fusion(db, p.patient_id)
            results.append(res)
        except ValueError as e:
            raise HTTPException(status_code=404, detail=str(e))
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Error fusing patient {p.patient_id}: {e}")
    return results

@router.get("/detection/patients/{patient_id}")
def get_patient_detection(patient_id: str, db: Session = Depends(get_db)):
    """
    Returns the detailed fused detection result for a single patient.
    """
    try:
        res = calculate_patient_fusion(db, patient_id)
        return res
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fusing patient {patient_id}: {e}")
