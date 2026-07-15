import uuid
from contextvars import ContextVar
from typing import Any, Dict, Optional
from fastapi import HTTPException, status
from fastapi.responses import JSONResponse

_request_id_ctx: ContextVar[str] = ContextVar("request_id", default="unknown")

def generate_request_id() -> str:
    return uuid.uuid4().hex[:12]

def set_request_id(request_id: str):
    _request_id_ctx.set(request_id)

def get_request_id() -> str:
    return _request_id_ctx.get()

class PrismError(HTTPException):
    def __init__(
        self,
        status_code: int,
        message: str,
        error_code: str = "INTERNAL_ERROR",
        details: Optional[Any] = None,
        request_id: Optional[str] = None,
    ):
        self.error_code = error_code
        self.message = message
        self.details = details
        self.request_id = request_id or get_request_id()
        super().__init__(status_code=status_code, detail=self.to_dict())

    def to_dict(self) -> Dict[str, Any]:
        return {
            "error": True,
            "message": self.message,
            "code": self.error_code,
            "request_id": self.request_id,
            "details": self.details or {},
        }

class AuthError(PrismError):
    def __init__(self, message: str = "Authentication required", error_code: str = "AUTH_REQUIRED", details: Any = None):
        super().__init__(status_code=status.HTTP_401_UNAUTHORIZED, message=message, error_code=error_code, details=details)

class ForbiddenError(PrismError):
    def __init__(self, message: str = "Insufficient permissions", error_code: str = "FORBIDDEN", details: Any = None):
        super().__init__(status_code=status.HTTP_403_FORBIDDEN, message=message, error_code=error_code, details=details)

class NotFoundError(PrismError):
    def __init__(self, message: str = "Resource not found", error_code: str = "NOT_FOUND", details: Any = None):
        super().__init__(status_code=status.HTTP_404_NOT_FOUND, message=message, error_code=error_code, details=details)

class ConflictError(PrismError):
    def __init__(self, message: str = "Resource already exists", error_code: str = "CONFLICT", details: Any = None):
        super().__init__(status_code=status.HTTP_409_CONFLICT, message=message, error_code=error_code, details=details)

class ValidationError(PrismError):
    def __init__(self, message: str = "Validation failed", error_code: str = "VALIDATION_ERROR", details: Any = None):
        super().__init__(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, message=message, error_code=error_code, details=details)

class ServiceUnavailableError(PrismError):
    def __init__(self, message: str = "Service temporarily unavailable", error_code: str = "SERVICE_UNAVAILABLE", details: Any = None):
        super().__init__(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, message=message, error_code=error_code, details=details)


def prism_error_response(status_code: int, message: str, error_code: str, request_id: str, details: Any = None) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={
            "error": True,
            "message": message,
            "code": error_code,
            "request_id": request_id,
            "details": details or {},
        },
    )
