using System;
using System.Linq;
using System.Threading.Tasks;
using Google.Apis.Calendar.v3.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PCAW_API.Model.Calendar;

namespace PCAW_API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class CalendarController : ControllerBase
    {
        private readonly ICalendarAppService _calendarAppService;

        public CalendarController(ICalendarAppService calendarAppService)
        {
            _calendarAppService = calendarAppService;
        }

        [HttpGet("events")]
        public async Task<ResponseValue<List<CalendarEventResponse>>> GetEvents(
            [FromQuery] DateTime? from,
            [FromQuery] DateTime? to
        )
        {
            var supabaseUserId = GetSupabaseUserId();
            var rangeFrom = from ?? DateTime.UtcNow;
            var rangeTo = to ?? rangeFrom.AddDays(30);

            var events = await _calendarAppService.ListEventsAsync(
                supabaseUserId,
                rangeFrom,
                rangeTo
            );

            return new ResponseValue<List<CalendarEventResponse>>
            {
                Status = StatusReponse.Success,
                Message = "Lấy danh sách sự kiện thành công.",
                Content = events.Select(Map).ToList(),
            };
        }

        [HttpPost("events")]
        public async Task<ResponseValue<CalendarEventResponse>> CreateEvent(
            [FromBody] CalendarEventRequest request
        )
        {
            var supabaseUserId = GetSupabaseUserId();
            var createdEvent = await _calendarAppService.CreateEventAsync(supabaseUserId, request);

            return new ResponseValue<CalendarEventResponse>
            {
                Status = StatusReponse.Success,
                Message = "Tạo sự kiện thành công.",
                Content = Map(createdEvent),
            };
        }

        [HttpPut("events/{eventId}")]
        public async Task<ResponseValue<CalendarEventResponse>> UpdateEvent(
            string eventId,
            [FromBody] CalendarEventRequest request
        )
        {
            var supabaseUserId = GetSupabaseUserId();
            var updatedEvent = await _calendarAppService.UpdateEventAsync(
                supabaseUserId,
                eventId,
                request
            );

            return new ResponseValue<CalendarEventResponse>
            {
                Status = StatusReponse.Success,
                Message = "Cập nhật sự kiện thành công.",
                Content = Map(updatedEvent),
            };
        }

        [HttpDelete("events/{eventId}")]
        public async Task<ResponseValue<object>> DeleteEvent(string eventId)
        {
            var supabaseUserId = GetSupabaseUserId();
            await _calendarAppService.DeleteEventAsync(supabaseUserId, eventId);

            return new ResponseValue<object>
            {
                Status = StatusReponse.Success,
                Message = "Xoá sự kiện thành công.",
                Content = null,
            };
        }

        [HttpGet("stats")]
        public async Task<ResponseValue<CalendarStatsResult>> GetStats(
            [FromQuery] DateTime? from,
            [FromQuery] DateTime? to
        )
        {
            var supabaseUserId = GetSupabaseUserId();
            var rangeTo = to ?? DateTime.UtcNow;
            var rangeFrom = from ?? rangeTo.AddDays(-30);

            var stats = await _calendarAppService.GetStatsAsync(supabaseUserId, rangeFrom, rangeTo);

            return new ResponseValue<CalendarStatsResult>
            {
                Status = StatusReponse.Success,
                Message = "Lấy thống kê thành công.",
                Content = stats,
            };
        }

        private Guid GetSupabaseUserId()
        {
            var supabaseUserId = User.FindFirst("sub")?.Value;
            if (string.IsNullOrEmpty(supabaseUserId))
            {
                throw new UnauthorizedException("Bạn chưa đăng nhập.");
            }

            return Guid.Parse(supabaseUserId);
        }

        private static CalendarEventResponse Map(Event googleEvent)
        {
            string? category = null;
            string? source = null;
            var privateProperties = googleEvent.ExtendedProperties?.Private__;
            if (privateProperties != null)
            {
                privateProperties.TryGetValue("category", out category);
                privateProperties.TryGetValue("source", out source);
            }

            return new CalendarEventResponse
            {
                Id = googleEvent.Id,
                Title = googleEvent.Summary,
                Description = googleEvent.Description,
                Start = googleEvent.Start?.DateTimeDateTimeOffset?.UtcDateTime,
                End = googleEvent.End?.DateTimeDateTimeOffset?.UtcDateTime,
                Category = category,
                Source = source,
                HtmlLink = googleEvent.HtmlLink,
                MeetLink = googleEvent.HangoutLink,
                Attendees =
                    googleEvent
                        .Attendees?.Where(a => !string.IsNullOrEmpty(a.Email))
                        .Select(a => new CalendarEventAttendee
                        {
                            Email = a.Email,
                            DisplayName = a.DisplayName,
                            ResponseStatus = a.ResponseStatus,
                        })
                        .ToList() ?? new List<CalendarEventAttendee>(),
            };
        }
    }
}
