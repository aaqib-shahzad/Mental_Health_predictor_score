import joblib
from fastapi import FastAPI
from pydantic import BaseModel
model = joblib.load('Mental_Health_Model.pkl')

app = FastAPI( )

# A first pydantic Model
class StudentData(BaseModel): # creating a base model. this model is used to define and validate input.
           Age : str   # performing data validation.
           Gender : str
           Country : str  
           Academic_Level : str
           Most_Used_Platform : str
           Purpose_Of_Use : str 
           Avg_Daily_Usage_Hours : float
           Daily_Unlocks : int
           Study_Hours : float
           Physical_Activity_Hours : float
           Sleep_Hours_Per_Night : float
           Stress_Level : float
        


@app.get('/')
def greet( ):
    return {'message': 'Welcome to Mental Health predictor'}

@app.post('/predict')
def predict(data: StudentData): # passing a base model
    pass