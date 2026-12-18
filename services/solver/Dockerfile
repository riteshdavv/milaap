FROM public.ecr.aws/lambda/python:3.11

COPY requirements.txt ${LAMBDA_TASK_ROOT}/
RUN pip install --no-cache-dir -r ${LAMBDA_TASK_ROOT}/requirements.txt

COPY model.py constraints.py objective.py validation.py diagnostics.py solve.py handler.py ${LAMBDA_TASK_ROOT}/

CMD ["handler.lambda_handler"]
